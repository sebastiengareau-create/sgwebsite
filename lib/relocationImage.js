// Photo d'annonce (data URL enregistrée) rendue en image
export function reponseImage(photo, { prive = false } = {}) {
  const m = photo && /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(photo.url);
  if (!m) return new Response("Introuvable", { status: 404 });
  return new Response(Buffer.from(m[2], "base64"), {
    headers: { "Content-Type": m[1], "Cache-Control": prive ? "private, max-age=3600" : "public, max-age=3600", "X-Content-Type-Options": "nosniff" },
  });
}
