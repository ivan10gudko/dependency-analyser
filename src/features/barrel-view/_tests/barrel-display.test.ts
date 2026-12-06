import { describe, expect, it } from "vitest";

import { buildModuleDependencyGraph } from "../../graph-data/build";
import type { AnalyzedModule } from "../../source-analyser/types";

import { buildBarrelDisplayGraph } from "../build-barrel-display-graph";
import { detectBarrelFolders } from "../detect-barrel-folders";
import { isBarrelNodeId, toBarrelNodeId } from "../barrel-node-id";

function graphFrom(modules: AnalyzedModule[]) {
  return buildModuleDependencyGraph(modules);
}

describe("detectBarrelFolders", () => {
  it("classifies internal-only siblings as hidden and deep-imported as exposed", () => {
    const graph = graphFrom([
      { path: "src/ui/index.ts", dependencies: ["src/ui/a.ts", "src/ui/b.ts"] },
      { path: "src/ui/a.ts", dependencies: [] },
      { path: "src/ui/b.ts", dependencies: [] },
      { path: "src/ui/public.ts", dependencies: [] },
      { path: "src/app.ts", dependencies: ["src/ui/index.ts", "src/ui/public.ts"] },
    ]);

    const folders = detectBarrelFolders(graph);
    const ui = folders.get("src/ui");
    expect(ui).toBeDefined();
    expect(ui!.indexModuleId).toBe("src/ui/index.ts");
    expect([...ui!.hiddenModules].sort()).toEqual(
      ["src/ui/a.ts", "src/ui/b.ts", "src/ui/index.ts"].sort(),
    );
    expect([...ui!.exposedModules]).toEqual(["src/ui/public.ts"]);
    expect(ui!.deepImports).toEqual([
      { importer: "src/app.ts", target: "src/ui/public.ts" },
    ]);
  });

  it("hides subfolder files that are only imported from inside the barrel", () => {
    const graph = graphFrom([
      {
        path: "src/features/configuration-analyser/index.ts",
        dependencies: [
          "src/features/configuration-analyser/model.ts",
          "src/features/configuration-analyser/parsers/tsconfig.ts",
        ],
      },
      {
        path: "src/features/configuration-analyser/model.ts",
        dependencies: ["src/features/configuration-analyser/parsers/tsconfig.ts"],
      },
      { path: "src/features/configuration-analyser/parsers/tsconfig.ts", dependencies: [] },
      {
        path: "src/features/configuration-analyser/parsers/typescript-config.ts",
        dependencies: ["src/features/configuration-analyser/parsers/tsconfig.ts"],
      },
      { path: "src/app.ts", dependencies: ["src/features/configuration-analyser/index.ts"] },
    ]);

    const folders = detectBarrelFolders(graph);
    const folder = folders.get("src/features/configuration-analyser");
    expect(folder).toBeDefined();
    expect([...folder!.hiddenModules].sort()).toEqual(
      [
        "src/features/configuration-analyser/index.ts",
        "src/features/configuration-analyser/model.ts",
        "src/features/configuration-analyser/parsers/tsconfig.ts",
        "src/features/configuration-analyser/parsers/typescript-config.ts",
      ].sort(),
    );
    expect([...folder!.exposedModules]).toEqual([]);

    const display = buildBarrelDisplayGraph(graph, {
      barrelViewEnabled: true,
      expandedDirectories: new Set(),
    });
    const barrelId = toBarrelNodeId("src/features/configuration-analyser");
    expect(display.nodes.has(barrelId)).toBe(true);
    expect(display.nodes.has("src/features/configuration-analyser/parsers/tsconfig.ts")).toBe(
      false,
    );
    expect(display.adjacencyList.get("src/app.ts")).toEqual(new Set([barrelId]));
  });

  it("keeps a subfolder file that is imported from outside the barrel", () => {
    const graph = graphFrom([
      {
        path: "src/ui/index.ts",
        dependencies: ["src/ui/internal/helper.ts"],
      },
      { path: "src/ui/internal/helper.ts", dependencies: [] },
      { path: "src/app.ts", dependencies: ["src/ui/index.ts", "src/ui/internal/helper.ts"] },
    ]);

    const folders = detectBarrelFolders(graph);
    const ui = folders.get("src/ui");
    expect([...ui!.exposedModules]).toEqual(["src/ui/internal/helper.ts"]);
    expect(ui!.deepImports).toEqual([
      { importer: "src/app.ts", target: "src/ui/internal/helper.ts" },
    ]);
  });

  it("leaves a nested barrel's files to that barrel", () => {
    const graph = graphFrom([
      { path: "src/ui/index.ts", dependencies: ["src/ui/button/index.ts"] },
      { path: "src/ui/button/index.ts", dependencies: ["src/ui/button/Button.tsx"] },
      { path: "src/ui/button/Button.tsx", dependencies: [] },
      { path: "src/app.ts", dependencies: ["src/ui/index.ts"] },
    ]);

    const folders = detectBarrelFolders(graph);
    expect([...folders.get("src/ui")!.hiddenModules]).toEqual(["src/ui/index.ts"]);
    expect([...folders.get("src/ui/button")!.hiddenModules].sort()).toEqual(
      ["src/ui/button/Button.tsx", "src/ui/button/index.ts"].sort(),
    );

    const display = buildBarrelDisplayGraph(graph, {
      barrelViewEnabled: true,
      expandedDirectories: new Set(),
    });
    const ui = toBarrelNodeId("src/ui");
    const button = toBarrelNodeId("src/ui/button");
    expect(display.nodes.has("src/ui/button/Button.tsx")).toBe(false);
    expect(display.adjacencyList.get(ui)).toEqual(new Set([button]));
  });
});

describe("buildBarrelDisplayGraph", () => {
  it("rewrites external edges through the barrel node when collapsed", () => {
    const canonical = graphFrom([
      { path: "src/ui/index.ts", dependencies: ["src/ui/a.ts"] },
      { path: "src/ui/a.ts", dependencies: [] },
      { path: "src/app.ts", dependencies: ["src/ui/index.ts"] },
    ]);

    const display = buildBarrelDisplayGraph(canonical, {
      barrelViewEnabled: true,
      expandedDirectories: new Set(),
    });

    const barrelId = toBarrelNodeId("src/ui");
    expect(display.nodes.has(barrelId)).toBe(true);
    expect(isBarrelNodeId(barrelId)).toBe(true);
    expect(display.nodes.has("src/ui/index.ts")).toBe(false);
    expect(display.nodes.has("src/ui/a.ts")).toBe(false);
    expect(display.adjacencyList.get("src/app.ts")).toEqual(new Set([barrelId]));
  });

  it("keeps deep-import targets visible with direct edges", () => {
    const canonical = graphFrom([
      { path: "src/ui/index.ts", dependencies: ["src/ui/internal.ts"] },
      { path: "src/ui/internal.ts", dependencies: [] },
      { path: "src/ui/public.ts", dependencies: [] },
      { path: "src/app.ts", dependencies: ["src/ui/index.ts", "src/ui/public.ts"] },
    ]);

    const display = buildBarrelDisplayGraph(canonical, {
      barrelViewEnabled: true,
      expandedDirectories: new Set(),
    });

    const barrelId = toBarrelNodeId("src/ui");
    expect(display.nodes.has("src/ui/public.ts")).toBe(true);
    expect(display.adjacencyList.get("src/app.ts")).toEqual(
      new Set([barrelId, "src/ui/public.ts"]),
    );
  });

  it("keeps the barrel oval when expanded but shows internal modules", () => {
    const canonical = graphFrom([
      { path: "src/ui/index.ts", dependencies: ["src/ui/a.ts"] },
      { path: "src/ui/a.ts", dependencies: [] },
      { path: "src/app.ts", dependencies: ["src/ui/index.ts"] },
    ]);

    const display = buildBarrelDisplayGraph(canonical, {
      barrelViewEnabled: true,
      expandedDirectories: new Set(["src/ui"]),
    });

    const barrelId = toBarrelNodeId("src/ui");
    expect(display.nodes.has(barrelId)).toBe(true);
    expect(display.nodes.has("src/ui/index.ts")).toBe(false);
    expect(display.nodes.has("src/ui/a.ts")).toBe(true);
    expect(display.adjacencyList.get("src/app.ts")).toEqual(new Set([barrelId]));
    expect(display.adjacencyList.get(barrelId)).toEqual(new Set(["src/ui/a.ts"]));
  });
});