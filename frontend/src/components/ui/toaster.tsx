import { useToast } from "@/hooks/use-toast"
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast"

export function Toaster() {
  const { toasts } = useToast()

  return (
    <ToastProvider duration={2400}>
      {toasts.map(function ({ id, title, description, action, duration, ...props }) {
        const toastDuration =
          typeof duration === "number" ? duration : 2400
        return (
          <Toast key={id} duration={toastDuration} {...props}>
            <div className="grid gap-1 pr-2">
              {title && <ToastTitle>{title}</ToastTitle>}
              {description && (
                <ToastDescription>{description}</ToastDescription>
              )}
            </div>
            {action}
            <ToastClose />
            <div
              className="toast-progress group-[.success]:bg-emerald-500 group-[.destructive]:bg-red-500"
              style={{ animationDuration: `${toastDuration}ms` }}
            />
          </Toast>
        )
      })}
      <ToastViewport />
    </ToastProvider>
  )
}
