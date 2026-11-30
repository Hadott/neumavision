import { type ComponentPropsWithoutRef, useEffect, useRef, useState } from "react";

import { api, getSession } from "../api";

export function useImageUrl(path?: string) {
  const session = getSession();
  const [image, setImage] = useState<{ path: string; session: typeof session; url: string }>();

  useEffect(() => {
    if (!path || !session) return;
    const controller = new AbortController();
    let url: string | undefined;

    api.imageBlob(path, controller.signal).then((blob) => {
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      setImage({ path, session, url });
    }).catch(() => {
      // El elemento conserva su texto alternativo si la imagen no se puede cargar.
    });

    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [path, session]);

  return image && image.path === path && image.session === session ? image.url : undefined;
}

type ImageProps = Omit<ComponentPropsWithoutRef<"img">, "src"> & { path: string };

export function AuthenticatedImage({ path, loading, ...props }: ImageProps) {
  const element = useRef<HTMLImageElement>(null);
  const [visible, setVisible] = useState(false);
  const lazy = loading === "lazy";
  const src = useImageUrl(!lazy || visible ? path : undefined);

  useEffect(() => {
    if (!lazy || visible || !element.current) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setVisible(true);
    });
    observer.observe(element.current);
    return () => observer.disconnect();
  }, [lazy, visible]);

  return <img {...props} ref={element} loading={loading} src={src} />;
}
