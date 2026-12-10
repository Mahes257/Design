/**
 * List toolbar: filters/refresh on the left, search/export/columns + count on the right.
 * The empty span is the anchor a table uses to put its Manage Columns control
 * between Export and the record count, so the table has no second toolbar row.
 */
export default function Toolbar({ left, right, count }) {
  return (
    <div className="list-toolbar">
      <div className="toolbar-left">{left}</div>
      <div className="toolbar-right">
        {right}
        <span className="toolbar-columns-slot" data-columns-slot="" />
        {count && <span className="toolbar-count">{count}</span>}
      </div>
    </div>
  );
}
