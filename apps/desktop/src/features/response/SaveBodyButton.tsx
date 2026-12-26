import { useState } from 'react';
import { saveResponseBody, type SaveBodyInput } from '../../data/http/response-file';
import { es } from '../../i18n/es';

/** Saves the body and says where it went. */
export function SaveBodyButton({
  input,
  label,
  className,
}: {
  input: SaveBodyInput;
  label: string;
  className: string;
}) {
  const [notice, setNotice] = useState<string | null>(null);

  const save = async () => {
    try {
      setNotice(es.response.body.saved(await saveResponseBody(input)));
    } catch (error) {
      console.error('Could not save the response body', error);
      setNotice(es.response.body.saveFailed);
    }
  };

  return (
    <>
      <button type="button" className={className} onClick={() => void save()}>
        {label}
      </button>
      {notice && (
        <span role="status" className="text-xs text-fg-muted">
          {notice}
        </span>
      )}
    </>
  );
}
