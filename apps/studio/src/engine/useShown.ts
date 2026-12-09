// Reactive read of the UI registry. The returned function is safe in a
// template: reading it subscribes the render to the version ref, and the
// subscription is released with the owning scope.
import { onScopeDispose, ref } from "vue";
import { ui } from "./ui";

export function useShown() {
  const version = ref(0);
  const off = ui.subscribe(() => version.value++);
  onScopeDispose(off);
  return (id: string) => {
    version.value; // the dependency that re-runs the caller on any registry change
    return ui.visible(id);
  };
}
