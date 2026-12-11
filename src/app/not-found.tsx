import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center p-6 text-center">
      <div>
        <p className="text-5xl font-semibold">404</p>
        <p className="mt-2 text-zinc-400">ไม่พบหน้าที่ต้องการ</p>
        <Link href="/" className="mt-4 inline-block text-emerald-400 hover:underline">
          กลับหน้าหลัก
        </Link>
      </div>
    </main>
  );
}
