# Using Scroally with a framework

`<scro-ally>` is a standard web component, so it works in any framework. Import Scroally once, in the browser, and place the element at the top level of your page.

## React

React 19 can use `<scro-ally>` directly. For React 18, or for typed props, use the wrapper:

```jsx
import "scroally";
import { Scroally } from "scroally/react";

export default function Layout({ children }) {
  return (
    <>
      {children}
      <Scroally ally="bird" insetTop="#header" onChange={(c) => console.log(c.label)} />
    </>
  );
}
```

With Next.js, render it in a client component (`"use client"`). Importing Scroally during server rendering is safe; it does nothing until it reaches the browser.

## Vue

Tell Vue that `scro-ally` is a custom element:

```js
// vite.config.js
vue({ template: { compilerOptions: { isCustomElement: (tag) => tag === "scro-ally" } } })
```

```vue
<script setup>
import "scroally";
</script>

<template>
  <scro-ally ally="cat" @scroally:change="(e) => console.log(e.detail)" />
</template>
```

## Svelte

```svelte
<script>
  import "scroally";
  import { onMount } from "svelte";

  let ally;
  onMount(() => ally.addEventListener("scroally:change", (e) => console.log(e.detail)));
</script>

<scro-ally ally="fish" bind:this={ally}></scro-ally>
```

## Angular

Add `CUSTOM_ELEMENTS_SCHEMA` to the component or module, import `"scroally"` in `main.ts`, then use `<scro-ally ally="plane"></scro-ally>` in a template.

## Plain HTML

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/scroally@1/dist/index.js"></script>
<scro-ally ally="rocket"></scro-ally>
```
