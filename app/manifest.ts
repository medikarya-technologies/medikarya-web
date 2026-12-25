import { DESK_LIGHT } from "../lib/theme"
import { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
    return {
        name: 'MediKarya',
        short_name: 'MediKarya',
        description: 'Clinical case practice for MBBS students',
        // The installed app opens on the student's dashboard (sign-in first if needed), not the marketing page.
        // id stays '/', the old start_url, so phones that already installed it see the same app, not a second one.
        id: '/',
        start_url: '/dashboard',
        display: 'standalone',
        background_color: DESK_LIGHT,
        theme_color: DESK_LIGHT,
        // Each size is a real file of that size: one 500px PNG listed as 192, 512 and 180 made browsers scale it themselves.
        icons: [
            { src: '/favicon.ico', sizes: '16x16 32x32 48x48', type: 'image/x-icon' },
            { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
            { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
    }
}
