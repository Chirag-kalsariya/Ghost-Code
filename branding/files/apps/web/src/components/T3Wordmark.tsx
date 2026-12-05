import type { SVGProps } from "react";

// Ghost Code: replaces the upstream T3 mark with the Ghost Code ghost glyph.
export function T3Wordmark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} viewBox="16 8 68 84" xmlns="http://www.w3.org/2000/svg">
      <path fill="currentColor" fillRule="evenodd" d="M18 47C18 26.5 32.3 10 50 10s32 16.5 32 37v40.5c0 2.6-3 3.9-4.9 2.1l-5.5-5.2a3 3 0 0 0-4.1 0l-5.4 5.1a3 3 0 0 1-4.1 0l-5.9-5.6a3 3 0 0 0-4.1 0l-5.9 5.6a3 3 0 0 1-4.1 0l-5.4-5.1a3 3 0 0 0-4.1 0l-5.5 5.2c-1.9 1.8-4.9.5-4.9-2.1ZM40 36.5a5.5 7 0 1 0 0 14 5.5 7 0 1 0 0-14Zm20 0a5.5 7 0 1 0 0 14 5.5 7 0 1 0 0-14Z" />
    </svg>
  );
}
