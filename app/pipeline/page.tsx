import { redirect } from "next/navigation";

/** "How it works" now lives on the home page; keep old links working. */
export default function PipelinePage() {
  redirect("/#how-it-works");
}
