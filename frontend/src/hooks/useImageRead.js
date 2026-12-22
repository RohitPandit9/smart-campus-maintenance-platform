import { useEffect, useRef, useState } from "react";

export const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp";

export default function useImageRead(maxMB = 5) {
  const active = useRef(null);
  const [reading, setReading] = useState(false);

  function cancel() {
    const reader = active.current;
    active.current = null;
    reader?.abort();
    setReading(false);
  }

  useEffect(
    () => () => {
      const reader = active.current;
      active.current = null;
      reader?.abort();
    },
    [],
  );

  function read(event, onReady, onError) {
    const files = Array.from(event.currentTarget.files || []);
    event.currentTarget.value = "";
    readFiles(files, onReady, onError);
  }

  function readFiles(files, onReady, onError) {
    if (!files.length) return;
    cancel();
    const [file] = files;
    if (files.length !== 1 || !IMAGE_ACCEPT.split(",").includes(file.type)) {
      return onError("Choose one JPEG, PNG or WebP image.");
    }
    if (!file.size || file.size > maxMB * 1024 * 1024) {
      return onError("Choose a non-empty image up to " + maxMB + " MB.");
    }
    const reader = new FileReader();
    active.current = reader;
    setReading(true);
    const finish = (message) => {
      if (active.current !== reader) return;
      active.current = null;
      setReading(false);
      if (message) onError(message);
      else onReady(reader.result, file);
    };
    reader.onerror = () =>
      finish("Could not read the image. Choose another file.");
    reader.onabort = () => finish("Image reading was cancelled.");
    reader.onload = async () => {
      try {
        const preview = new Image();
        preview.src = reader.result;
        await preview.decode();
        finish();
      } catch {
        finish(
          "This image could not be decoded. Choose a valid JPEG, PNG or WebP.",
        );
      }
    };
    try {
      reader.readAsDataURL(file);
    } catch {
      reader.onerror();
    }
  }
  return { read, readFiles, reading, cancel };
}
