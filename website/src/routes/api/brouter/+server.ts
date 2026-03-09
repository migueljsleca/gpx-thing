import type { RequestHandler } from './$types';

const upstream = 'https://brouter.gpx.studio';

export const GET: RequestHandler = async ({ url, fetch }) => {
    const upstreamUrl = `${upstream}?${url.searchParams.toString()}`;
    const response = await fetch(upstreamUrl);

    return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: {
            'content-type': response.headers.get('content-type') ?? 'application/geo+json',
        },
    });
};
