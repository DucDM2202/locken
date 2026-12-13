export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="pt-safe pb-safe mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-6 py-10">
      <div className="mb-8 text-center">
        <div className="mx-auto mb-3 flex size-16 items-center justify-center rounded-3xl bg-primary text-3xl">
          📸
        </div>
        <h1 className="text-2xl font-bold">StudyLocket</h1>
        <p className="text-sm text-muted-foreground">Mỗi ngày một ảnh, cả nhóm cùng học</p>
      </div>
      {children}
    </main>
  );
}
