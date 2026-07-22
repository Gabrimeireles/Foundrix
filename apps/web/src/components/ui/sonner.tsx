import { Toaster as SonnerToaster } from "sonner";

export function Toaster() {
  return (
    <SonnerToaster
      theme="dark"
      toastOptions={{
        classNames: {
          toast: "!bg-graphite-700 !border !border-graphite-600 !rounded-lg !shadow-card-dark",
          title: "!text-white !font-bold !text-body-sm",
          description: "!text-graphite-200 !text-body-sm",
          error: "!border-danger-500",
          success: "!border-success-500"
        }
      }}
    />
  );
}
