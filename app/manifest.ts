import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Let's Study Bible",
    short_name: 'Study Bible',
    description: 'Read the Bible daily with your community.',
    start_url: '/',
    display: 'standalone',
    background_color: '#FBFAF6',
    theme_color: '#0F3B2A',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
