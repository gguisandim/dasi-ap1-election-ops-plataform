import { Button } from "@eops/ui";
import type { Printable } from "./service";
import { Panel } from "./common";
import styles from "./poll-workers.module.css";

export function DocumentPreview({ document, close }: { document: Printable; close: () => void }) {
  function download() {
    const file = new Blob([document.title, "\n\n", document.body], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const link = window.document.createElement("a");
    link.href = url;
    link.download = "documento-mesarios.txt";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }

  function print() {
    const view = window.open("", "_blank");
    if (!view) return;
    view.opener = null;
    view.document.title = document.title;
    const heading = view.document.createElement("h1");
    const body = view.document.createElement("div");
    heading.textContent = document.title;
    body.textContent = document.body;
    body.style.whiteSpace = "pre-wrap";
    view.document.body.append(heading, body);
    view.print();
  }

  return (
    <Panel title={document.title}>
      <div className={styles.document}>{document.body}</div>
      <div className={styles.actions}>
        <Button type="button" onClick={download}>Baixar documento</Button>
        <Button type="button" secondary onClick={print}>Imprimir</Button>
        <Button type="button" secondary onClick={close}>Fechar documento</Button>
      </div>
    </Panel>
  );
}
