<script lang="ts">
    import { onDestroy, untrack } from "svelte";
    import { numberPad, attach, detach } from "../lib/numberPad.svelte";

    let {
        placeholder = "",
        value = $bindable(),
        strValue = $bindable(),
        ref = $bindable(),
        datacy = undefined,
        pad = null,
        maxlength = null,
        pattern = "[0-9]*",
        validator = () => true,
        style = "",
        initRow = () => {},
        onEnter = () => {},
        size = undefined,
        min = undefined,
        inputmode = undefined,
        allowMinus = false,
        class: className = "",
    } = $props();

    function isValid() {
        return validator(strValue);
    }

    function padValue() {
        if (pad > 0 && strValue && isValid() && strValue.length === 1) {
            strValue = strValue.padStart(pad, "0");
        }
    }

    // Android (Chrome, the Capacitor WebView, Firefox) gets the numeric pad,
    // which on Gboard includes a '-' key for negative TK minutes.  The
    // Capacitor WebView has no window.chrome, so don't gate Android on it.
    function defaultInputMode() {
        const ua = navigator.userAgent;
        if (/Android/i.test(ua)) return "numeric";
        if ("chrome" in window && /iPhone/i.test(ua)) return "numeric";
        return undefined;
    }

    // On touch screens held upright our own keypad (NumberPad.svelte) replaces the OS keyboard:
    // inputmode="none" keeps the OS keyboard down while the field still takes focus.
    // The inputmode logic above still applies whenever the keypad is off.
    // The event's element, not `ref`: a field focused while it mounts (a new row) can fire focus
    // before bind:this has set ref.
    let input: HTMLInputElement | null = null

    function onFocus(e: FocusEvent) {
        input = e.currentTarget as HTMLInputElement
        attach(input, { allowMinus })
    }

    function onBlur(e: FocusEvent) {
        detach(e.currentTarget as HTMLInputElement)
        padValue()
    }

    // Removed while focused (Back, Reset, a deleted row): WebKit fires no blur, so let go here.
    onDestroy(() => {
        if (input) detach(input)
    })

    // Lots of complication in this component to ensure that NaN works
    // for value.  The first effect keeps value in sync with strValue,
    // the second keeps the string strValue in sync with value.
    // Another reason to revisit rewriting this component.

    $effect(() => {
        if (isValid()) {
            value = parseInt(strValue);
        } else {
            value = NaN;
        }
    });

    $effect(() => {
        const v = value;
        const parsed = untrack(() => isValid() ? parseInt(strValue) : NaN);
        if (Object.is(v, parsed)) return;      // text already represents v, so do nothing
        strValue = Number.isFinite(v) ? String(v) : '';   // external change, so overwrite the text
    });
</script>

<input
    data-cy={datacy}
    class:error={!isValid()}
    class="{className} mono field h-10"
    {style}
    {placeholder}
    {maxlength}
    {pattern}
    inputmode={numberPad.enabled ? "none" : (inputmode ?? defaultInputMode())}
    data-numpad
    {size}
    {min}
    bind:value={strValue}
    bind:this={ref}
    onfocus={onFocus}
    onblur={onBlur}
    use:initRow
    onkeydown={(e) => {
        if (e.key === "Enter") {
            onEnter();
        }
    }}
/>

<style>
    .error {
        background-color: rgba(255, 0, 0, 0.47);
    }
</style>
