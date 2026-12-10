export function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export function problem(message: string, status = 400) {
  return reply({ message }, status);
}
