/**
 * Minimal renderHook test utility that works without jsdom or react-test-renderer.
 *
 * Since hooks import { useState, useEffect, useRef } from 'react' as destructured
 * bindings, we cannot patch React at runtime. Instead, each test file must use
 * jest.mock('react', ...) to intercept these calls.
 *
 * This module provides the mock implementations and a renderHook function that
 * expects React to already be mocked by the test file's jest.mock() setup module.
 */

export type Cleanup = () => void;
export type EffectCallback = () => void | Cleanup;

export interface MockState<T = unknown> {
  value: T;
  setter: (val: T | ((prev: T) => T)) => void;
}

export interface HookTestEnv {
  states: MockState[];
  effects: Array<{ callback: EffectCallback; deps: unknown[] | undefined; cleanup?: Cleanup }>;
  refs: Array<{ current: unknown }>;
  stateIndex: number;
  effectIndex: number;
  refIndex: number;
}

let currentEnv: HookTestEnv | null = null;

export function getEnv(): HookTestEnv {
  if (!currentEnv) throw new Error('renderHook not active');
  return currentEnv;
}

export function mockUseState<T>(initial: T | (() => T)): [T, (val: T | ((prev: T) => T)) => void] {
  const env = getEnv();

  if (env.stateIndex < env.states.length) {
    const existing = env.states[env.stateIndex] as MockState<T>;
    env.stateIndex++;
    return [existing.value, existing.setter];
  }

  const resolvedInitial = typeof initial === 'function' ? (initial as () => T)() : initial;
  const state: MockState<T> = {
    value: resolvedInitial,
    setter: (val: T | ((prev: T) => T)) => {
      state.value = typeof val === 'function' ? (val as (prev: T) => T)(state.value) : val;
    },
  };
  env.states.push(state as MockState);
  env.stateIndex++;
  return [state.value, state.setter];
}

export function mockUseEffect(callback: EffectCallback, deps?: unknown[]): void {
  const env = getEnv();

  if (env.effectIndex < env.effects.length) {
    env.effectIndex++;
    return;
  }

  env.effects.push({ callback, deps });
  env.effectIndex++;
}

export function mockUseCallback<T>(callback: T, _deps?: unknown[]): T {
  return callback;
}

export function mockUseRef<T>(initial: T): { current: T } {
  const env = getEnv();

  if (env.refIndex < env.refs.length) {
    const existing = env.refs[env.refIndex] as { current: T };
    env.refIndex++;
    return existing;
  }

  const ref = { current: initial };
  env.refs.push(ref);
  env.refIndex++;
  return ref;
}

interface RenderHookResult<T> {
  result: { current: T };
  env: HookTestEnv;
  rerender: () => void;
  runEffects: () => void;
  unmount: () => void;
}

/**
 * Renders a hook by calling it with mocked React primitives.
 * IMPORTANT: the test file must call jest.mock('react', ...) before importing
 * the hook under test, using the mock* functions exported from this module.
 */
export function renderHook<T>(hook: () => T): RenderHookResult<T> {
  currentEnv = {
    states: [],
    effects: [],
    refs: [],
    stateIndex: 0,
    effectIndex: 0,
    refIndex: 0,
  };

  const result: { current: T } = { current: undefined as unknown as T };
  result.current = hook();

  const env = currentEnv;

  const runEffects = () => {
    for (const effect of env.effects) {
      const cleanup = effect.callback();
      if (typeof cleanup === 'function') {
        effect.cleanup = cleanup;
      }
    }
  };

  const unmount = () => {
    for (const effect of env.effects) {
      if (effect.cleanup) {
        effect.cleanup();
      }
    }
  };

  const rerender = () => {
    env.stateIndex = 0;
    env.effectIndex = 0;
    env.refIndex = 0;
    result.current = hook();
  };

  return { result, env, rerender, runEffects, unmount };
}
