// У старой версии marked нет своих типов — описываем то, чем пользуемся
declare module 'marked' {
  interface MarkedOptions {
    gfm?: boolean;
    breaks?: boolean;
    sanitize?: boolean;
  }
  function marked(src: string, options?: MarkedOptions): string;
  export default marked;
}
