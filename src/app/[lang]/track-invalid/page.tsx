import { redirect } from "next/navigation";

export default async function TrackInvalid({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  redirect(`/track?invalid=${lang}`);
}
