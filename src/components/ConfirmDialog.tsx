import { useUi } from '../ui';

/** Popup xác nhận cho các thao tác xoá. */
export function ConfirmDialog() {
  const { ask, closeAsk } = useUi();
  if (!ask) return null;
  return (
    <div className="overlay center confirm-wrap" onClick={closeAsk}>
      <div className="confirm" role="alertdialog" aria-label={ask.title} onClick={(e) => e.stopPropagation()}>
        <h3>{ask.title}</h3>
        {ask.body && <p>{ask.body}</p>}
        <div className="confirm-actions">
          <button className="btn outline" onClick={closeAsk}>Huỷ</button>
          <button className="btn danger" onClick={() => { ask.onOk(); closeAsk(); }}>{ask.ok}</button>
        </div>
      </div>
    </div>
  );
}
