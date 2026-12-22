import { useEffect, useState } from "react";
import apiClient from "../../services/api/apiClient";

const localFile = /^\/api\/files\/[a-f0-9-]{36}\.(png|jpg|webp)$/;

export default function StoredImage({ src, ...props }) {
  const [loaded, setLoaded] = useState(null);
  const [failed, setFailed] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const local = localFile.test(src);

  useEffect(() => {
    if (!local) return;
    const controller = new AbortController();
    let url;
    apiClient
      .get(src.slice(4), { responseType: "blob", signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(data);
        setLoaded({ src, url });
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(src);
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [src, local, attempt]);

  if (src && failed === src) {
    if (props.alt === "") return <span aria-hidden="true">?</span>;
    return (
      <div
        className="rounded-lg bg-mist p-3 text-sm text-ink-soft"
        role="status"
      >
        Image unavailable.{" "}
        <button
          type="button"
          className="underline"
          onClick={() => {
            setLoaded(null);
            setFailed(null);
            setAttempt((value) => value + 1);
          }}
        >
          Retry
        </button>
      </div>
    );
  }

  const source = local ? (loaded?.src === src ? loaded.url : undefined) : src;
  return (
    <img key={attempt} {...props} src={source} onError={() => setFailed(src)} />
  );
}
