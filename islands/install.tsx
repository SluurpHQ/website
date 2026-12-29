// The install one-liner, for the system the reader is on, with a Copy button: a dark command line and, under it, the
// systems to pick from. Drawn on the server with the macOS/Linux line; in the browser it switches to Windows' when
// that is where it is read.
import { useSignal } from "@sluurp/react";
import { CheckIcon, CopyIcon } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const LINES = {
  unix: "curl -fsSL https://raw.githubusercontent.com/SluurpHQ/releases/main/install.sh | sh",
  windows: "irm https://raw.githubusercontent.com/SluurpHQ/releases/main/install.ps1 | iex",
};
type Os = keyof typeof LINES;

export default function Install() {
  const [os, setOs] = useSignal<Os>(typeof navigator !== "undefined" && /Win/.test(navigator.platform) ? "windows" : "unix");
  const [copied, setCopied] = useSignal(false);
  const copy = async () => {
    await navigator.clipboard.writeText(LINES[os]);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="install">
      <div className="install-line">
        <code>
          <span className="install-prompt">{os === "windows" ? "> " : "$ "}</span>{LINES[os]}
        </code>
        <button type="button" className="install-copy" aria-label={copied ? "Copied" : "Copy install command"} onClick={copy}>
          {copied ? <CheckIcon className="size-4" aria-hidden /> : <CopyIcon className="size-4" aria-hidden />}
        </button>
      </div>
      <Tabs value={os} onValueChange={(v: Os) => setOs(v)}>
        <TabsList className="install-tabs">
          <TabsTrigger value="unix">macOS &amp; Linux</TabsTrigger>
          <TabsTrigger value="windows">Windows</TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  );
}
