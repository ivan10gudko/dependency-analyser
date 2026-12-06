import { fileNameOf } from "../../../lib/path";
import { ListRow } from "../../../shared/ui";
import { RULE_LABELS, type AnalysisIssue } from "../../analysis";
import { useGraphInteraction } from "../../graph-interaction";

import { ModuleLinkList } from "./module-link-list";

export interface IssueDetailProps {
  issue: AnalysisIssue;
}

export function IssueDetail({ issue }: IssueDetailProps) {
  const { focusModule } = useGraphInteraction();
  const locksFileTab = issue.moduleIds.length > 1;
  const files = issue.moduleIds.map((id) => ({ id, name: fileNameOf(id) }));

  return (
    <div className="wb-issue-detail">
      <section className="wb-inspector-section">
        <h3 className="wb-inspector-heading">{RULE_LABELS[issue.ruleId]}</h3>
        <p className="wb-issue-detail-message">{issue.message}</p>
        {locksFileTab && (
          <p className="wb-issue-detail-hint">
            Several files are involved, so the File tab stays closed. Open a file below to inspect it.
          </p>
        )}
      </section>
      <ModuleLinkList
        title="Files"
        items={files}
        emptyLabel="This problem does not name a file."
        onSelect={focusModule}
      />
      {issue.edges.length > 0 && (
        <section className="wb-inspector-section">
          <h3 className="wb-inspector-heading">
            Imports
            <span className="wb-inspector-count">{issue.edges.length}</span>
          </h3>
          <ul className="wb-inspector-list">
            {issue.edges.map((edge) => (
              <li key={`${edge.from}->${edge.to}`}>
                <ListRow>
                  <span className="wb-module-link-name">
                    {fileNameOf(edge.from)} → {fileNameOf(edge.to)}
                  </span>
                  <span className="wb-issue-edge-path">
                    {edge.from} → {edge.to}
                  </span>
                </ListRow>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
