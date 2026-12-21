export const dynamic = "force-dynamic";

const NOT_FOUND = Object.freeze({ error: "not found" });
const HEADERS = Object.freeze({ "Cache-Control": "no-store" });

function notFound() {
  return Response.json(NOT_FOUND, { status: 404, headers: HEADERS });
}

export const GET = notFound;
export const POST = notFound;
export const PUT = notFound;
export const PATCH = notFound;
export const DELETE = notFound;
