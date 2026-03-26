## TalentStar

**TalentStar** is a premium global talent discovery platform for **short-form videos**, **YouTube-style playback**, and **live performances**—combining the best ideas from **YouTube, TikTok, Netflix, and Twitch**.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

### Key routes

- `/`: Home feed
- `/trending`: Trending ranking (views/likes/comments/shares/watch-time + recency)
- `/categories`: Category discovery
- `/live`: Live talent shows (UI demo) + chat panel (UI demo)
- `/upload`: Creator upload page (UI demo)
- `/video/[id]`: YouTube-style video page + comments
- `/profile/[handle]`: Creator profile

### Architecture (home & playback)

- **Home (`/`)** is built from `app/(main)/page.tsx` using `CategoryBar`, `HomeFeed`, and `loadHomePageData()` from `modules/feed`. There is no separate `components/youtube-home` or `components/youtube` tree in this repo; the YouTube-style experience lives under `components/home`, `components/video`, and shared cards.
- **`/watch/[id]`** is not a page route; `next.config.ts` redirects it to **`/video/[id]`** (canonical watch URL).
- **Edge middleware** is implemented in root **`proxy.ts`** (Next.js 16 convention), not a separate `middleware.ts` file.

### Security

See `SECURITY.md` for the deployment checklist and hardening steps.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
