// The plugins catalog listed in the admin UI Marketplace.
import PluginStore from "../islands/plugin-store.tsx";

export const data = { title: "Plugins", description: "Official and community plugins for Sluurp." };

export default function PluginsPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 md:py-14">
      <h1 className="text-3xl font-semibold tracking-tight text-balance">Plugins</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground text-pretty">
        Install plugins from the Marketplace screen in your admin UI. All official Sluurp plugins are open source under the MIT License.
      </p>
      <div className="mt-8">
        <PluginStore />
      </div>
    </main>
  );
}
