import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Let's Study Bible",
    short_name: 'Study Bible',
    description: 'Read the Bible daily with your community.',
    start_url: '/',
    display: 'standalone',
    background_color: '#F5F5F2',
    theme_color: '#3A4BDB',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
