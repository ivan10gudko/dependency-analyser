import { useMemo } from "react";

import { ScrollArea } from "../../../shared/ui";
import { useGraphInteraction } from "../../graph-interaction";
import { collectDirectories } from "../../graph-filters";

import { MaskField } from "./mask-field";

export function FiltersPanel() {
  const {
    showTestFiles,
    folderMasks,
    fileMasks,
    fileExceptions,
    moduleIds,
    setShowTestFiles,
    addFolderMasks,
    removeFolderMask,
    addFileMasks,
    removeFileMask,
    addFileExceptions,
    removeFileException,
  } = useGraphInteraction();
  const directories = useMemo(() => collectDirectories(moduleIds), [moduleIds]);

  return (
    <ScrollArea className="wb-panel-scroll">
      <div className="wb-filters">
      <p className="wb-view-intro">
        Hide modules from the graph. The file tree and problem list stay unchanged.
      </p>
      <label className="wb-view-toggle">
        <input
          type="checkbox"
          checked={showTestFiles}
          onChange={(event) => setShowTestFiles(event.target.checked)}
        />
        <span>Show test files</span>
      </label>
      <p className="wb-view-hint">
        When off, files whose names contain <span className="wb-mask-code">.test.ts</span> or{" "}
        <span className="wb-mask-code">.test.js</span> are hidden, including{" "}
        <span className="wb-mask-code">.test.tsx</span> and{" "}
        <span className="wb-mask-code">.test.jsx</span>.
      </p>
      <MaskField
        label="Hidden folders"
        hint="A folder mask hides that folder and everything inside it. * is one path segment, ** is any depth."
        placeholder="Folder mask or path"
        masks={folderMasks}
        paths={directories}
        onAdd={addFolderMasks}
        onRemove={removeFolderMask}
      />
      <MaskField
        label="Hidden files"
        hint="A mask without / matches the file name in any folder, so *.model.ts hides every such file. A mask with / matches the full path; * stays inside one segment."
        placeholder="File mask or path"
        masks={fileMasks}
        paths={moduleIds}
        onAdd={addFileMasks}
        onRemove={removeFileMask}
        matchFileName
      />
      <MaskField
        label="Exceptions"
        hint="A matching file stays visible when a hidden-file mask would remove it. index.ts keeps barrel folders that are only reached through their index."
        placeholder="Exception, e.g. index.ts"
        masks={fileExceptions}
        paths={moduleIds}
        onAdd={addFileExceptions}
        onRemove={removeFileException}
        matchFileName
      />
      </div>
    </ScrollArea>
  );
}
