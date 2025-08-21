import dynamic from "next/dynamic";

const Viewer = dynamic(() => import("../components/Viewer").then(mod => mod.Viewer), {
  ssr: false,
});

export default function Home() {
  return (
    <main className="h-screen bg-gray-100">
      <Viewer />
    </main>
  );
}