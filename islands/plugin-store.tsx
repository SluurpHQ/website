// The plugins sluurp.org lists: browsed here, bought and installed from a server's admin, under Marketplace.
import { useEffect, useState } from "react";
import { Details, Section, type StoreItem } from "@sluurp-plugins/storefront/admin/lib/store.tsx";

type Product = {
  id: string; slug: string; title: string; pitch: string; kind: string; category: string; icon: string; cover: string; featured: boolean;
  price_cents: number; was_cents: number; currency: string; included_with: string; rating: { average: number; count: number };
  seller: { name: string; verified: boolean } | null; description?: string; media?: string[]; addons?: Product[];
  reviews?: { name: string; rating: number; text: string; date?: string }[];
};

const item = (p: Product): StoreItem => ({
  id: p.slug, name: p.title, pitch: p.pitch, category: p.category, kind: p.kind, icon: p.icon, cover: p.cover, featured: p.featured,
  publisher: p.seller?.name, verified: p.seller?.verified, rating: p.rating,
  pill: { label: "MIT", tone: "free" },
});

export default function PluginStore() {
  const [all, setAll] = useState<Product[]>([]);
  const [open, setOpen] = useState<Product | null>(null);
  useEffect(() => {
    fetch("/api/commerce/products").then((r) => r.json()).then((d) => setAll(d.items ?? []));
  }, []);

  const show = async (i: StoreItem) => {
    setOpen(await (await fetch(`/api/commerce/products/${encodeURIComponent(i.id)}`)).json());
    scrollTo({ top: 0 });
  };

  return (
    <div className="not-prose">
      {open ? (
        <Details
          item={item(open)}
          description={open.description}
          media={open.media}
          reviews={open.reviews}
          addons={(open.addons ?? []).map(item)}
          onOpen={show}
          onBack={() => setOpen(null)}
          primary={{ label: "Install from your admin UI", onClick: () => (location.href = "/docs/plugins") }}
        />
      ) : (
        <div className="grid gap-8">
          <Section title="Plugins" items={all.map(item)} onOpen={show} />
        </div>
      )}
    </div>
  );
}
