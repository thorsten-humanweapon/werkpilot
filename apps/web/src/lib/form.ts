import { startTransition, type FormEvent } from "react";

/**
 * React 19 resets uncontrolled forms after an action. For forms that show validation errors we
 * keep the entered values by submitting manually (incl. the clicked submit button).
 */
export function submitKeepingValues(action: (fd: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const fd = new FormData(e.currentTarget, submitter);
    startTransition(() => action(fd));
  };
}
