import type { VueWrapper } from '@vue/test-utils';
import axe from 'axe-core';
import { expect } from 'vitest';

/**
 * Runs axe-core against one element.
 *
 * Colour contrast is disabled because jsdom has no layout or paint engine, so
 * the rule cannot compute computed colours; contrast was reviewed manually
 * against the shared design tokens.
 *
 * @param target - Rendered element to audit.
 */
export async function expectNoAxeViolations(target: Element): Promise<void> {
  const results = await axe.run(target, {
    rules: { 'color-contrast': { enabled: false } },
  });
  const violations = results.violations.map((violation) => ({
    id: violation.id,
    help: violation.help,
    targets: violation.nodes.map((node) => JSON.stringify(node.target)),
  }));

  expect(violations).toEqual([]);
}

/** Options of {@link checkAccessible}. */
export interface AccessibleMountOptions {
  /** Wrap the component in a `main` landmark; disable for components that render their own. */
  readonly wrapInLandmark?: boolean;
}

/**
 * Mounts a component inside a container, audits it and cleans up.
 *
 * A `main` wrapper keeps the axe `region` rule meaningful for a component
 * rendered on its own. Whole pages that already render their own landmarks use
 * a plain container instead.
 *
 * @param mountComponent - Callback that mounts the component on the given node.
 * @param options - Container choice.
 */
export async function checkAccessible(
  mountComponent: (attachTo: HTMLElement) => VueWrapper,
  options: AccessibleMountOptions = {},
): Promise<void> {
  const host = document.createElement(options.wrapInLandmark === false ? 'div' : 'main');

  document.body.append(host);

  const wrapper = mountComponent(host);

  try {
    await expectNoAxeViolations(host);
  } finally {
    wrapper.unmount();
    host.remove();
  }
}
