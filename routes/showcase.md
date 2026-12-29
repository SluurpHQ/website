---
title: Showcase
description: Production sites and applications built with Sluurp, and how to submit yours.
---

<div class="frame"><div class="prose mx-auto max-w-3xl px-5 py-10 md:px-10 md:py-14">

# Showcase

<p class="lead">Production sites and apps built with Sluurp. We curate entries for quality and polish.</p>

## Built with Sluurp

<article class="not-prose my-8 overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-sm">
  <a href="https://glidedeck.app" class="block bg-black" aria-label="GlideDeck website">
    <img src="/docs-img/showcase/glidedeck.webp" width="1440" height="900" alt="GlideDeck website showing the headline 'Your DJ sidekick', download and purchase buttons, and a color-coded track timeline." class="block h-auto w-full outline outline-1 -outline-offset-1 outline-white/10" loading="lazy">
  </a>
  <div class="grid gap-5 p-6 md:p-8">
    <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h3 class="text-xl font-semibold tracking-tight">GlideDeck</h3>
      <a href="https://glidedeck.app" class="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">glidedeck.app</a>
    </div>
    <p class="text-pretty leading-relaxed text-muted-foreground">A DJ application for Windows that arranges a full mix automatically, then lets you refine transitions, add effects and loops, and export the final audio. Its website, downloads, checkout, and licensing all run on one Sluurp server.</p>
    <ul class="grid gap-3 text-sm sm:grid-cols-2">
      <li class="rounded-xl bg-muted/60 p-4"><span class="mb-1 block font-medium">License server</span><span class="text-muted-foreground">The <a href="/docs/plugins#licenses" class="underline underline-offset-4 hover:text-foreground">Licenses</a> plugin issues cryptographically signed keys, manages 14-day trials, supports online and offline activation, and lets users transfer a license across up to three machines.</span></li>
      <li class="rounded-xl bg-muted/60 p-4"><span class="mb-1 block font-medium">Storefront</span><span class="text-muted-foreground">The Store plugin handles sales with Paddle as merchant of record and delivers the license key automatically upon purchase.</span></li>
      <li class="rounded-xl bg-muted/60 p-4"><span class="mb-1 block font-medium">Website</span><span class="text-muted-foreground">Server-rendered pages handle the marketing site, customer account area, and installer downloads.</span></li>
      <li class="rounded-xl bg-muted/60 p-4"><span class="mb-1 block font-medium">Single deployment</span><span class="text-muted-foreground">The website, database, and license server run as a single Sluurp binary.</span></li>
    </ul>
  </div>
</article>

## Submit your project

Open a [showcase issue](https://github.com/SluurpHQ/releases/issues/new?template=showcase.yml) on the Sluurp releases repository with your site's name, URL, a short description, and a screenshot. Selected projects appear here and on the [wiki Showcase](https://github.com/SluurpHQ/releases/wiki/Showcase).

</div></div>
