import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VueUmamiPlugin } from '../src/index';

const TRACKER_SELECTOR = 'script[data-umami-plugin]';
const RECORDER_SELECTOR = 'script[data-umami-plugin-recorder]';

function triggerScriptError(script: HTMLScriptElement | null): void {
    expect(script).not.toBeNull();
    const onerror = script?.onerror;
    expect(onerror).not.toBeNull();
    if (!onerror) {
        throw new Error('Expected the script to register an onerror handler.');
    }
    onerror.call(script, new Event('error'));
}

function triggerScriptLoad(script: HTMLScriptElement | null): void {
    expect(script).not.toBeNull();
    const onload = script?.onload;
    expect(onload).not.toBeNull();
    if (!onload) {
        throw new Error('Expected the script to register an onload handler.');
    }
    onload.call(script, new Event('load'));
}

describe('session replay recorder', () => {

    beforeEach(() => {
        document.head.innerHTML = '';
        (window as any).umami = undefined;
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('injects the recorder with the derived URL after the tracker loads', () => {
        VueUmamiPlugin({
            websiteID: 'test-website-id',
            allowLocalhost: true,
            replays: true
        }).install();

        expect(document.head.querySelector(RECORDER_SELECTOR)).toBeNull();
        triggerScriptLoad(document.head.querySelector(TRACKER_SELECTOR) as HTMLScriptElement | null);

        const recorder = document.head.querySelector(RECORDER_SELECTOR) as HTMLScriptElement | null;
        expect(recorder).not.toBeNull();
        expect(recorder?.getAttribute('src')).toBe('https://us.umami.is/recorder.js');
        expect(recorder?.defer).toBe(true);
        expect(recorder?.getAttribute('data-website-id')).toBe('test-website-id');
    });

    it('does not inject the recorder unless replays is enabled', () => {
        VueUmamiPlugin({
            websiteID: 'test-website-id',
            allowLocalhost: true
        }).install();
        triggerScriptLoad(document.head.querySelector(TRACKER_SELECTOR) as HTMLScriptElement | null);

        expect(document.head.querySelector(RECORDER_SELECTOR)).toBeNull();
    });

    it('derives the recorder URL from a custom scriptSrc directory', () => {
        VueUmamiPlugin({
            websiteID: 'test-website-id',
            allowLocalhost: true,
            scriptSrc: 'https://stats.example.com/analytics/script.js',
            replays: true
        }).install();
        triggerScriptLoad(document.head.querySelector(TRACKER_SELECTOR) as HTMLScriptElement | null);

        const recorder = document.head.querySelector(RECORDER_SELECTOR) as HTMLScriptElement | null;
        expect(recorder?.getAttribute('src')).toBe('https://stats.example.com/analytics/recorder.js');
    });

    it('warns and skips the recorder when the URL cannot be derived from a relative scriptSrc', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        VueUmamiPlugin({
            websiteID: 'test-website-id',
            allowLocalhost: true,
            scriptSrc: '/analytics/script.js',
            replays: true
        }).install();

        expect(warn).toHaveBeenCalledWith(expect.stringContaining('Unable to derive'));
        const tracker = document.head.querySelector(TRACKER_SELECTOR) as HTMLScriptElement | null;
        expect(tracker).not.toBeNull();
        triggerScriptLoad(tracker);
        expect(document.head.querySelector(RECORDER_SELECTOR)).toBeNull();
    });

    it('injects the recorder alongside auto-tracking when both are enabled', () => {
        VueUmamiPlugin({
            websiteID: 'test-website-id',
            allowLocalhost: true,
            autoTrack: true,
            replays: true
        }).install();

        const tracker = document.head.querySelector(TRACKER_SELECTOR) as HTMLScriptElement | null;
        expect(tracker?.getAttribute('data-auto-track')).toBe('true');
        triggerScriptLoad(tracker);
        expect(document.head.querySelector(RECORDER_SELECTOR)).not.toBeNull();
    });

    it('uses an explicit recorderSrc when provided', () => {
        VueUmamiPlugin({
            websiteID: 'test-website-id',
            allowLocalhost: true,
            replays: true,
            recorderSrc: 'https://recorders.example.com/custom-recorder.js'
        }).install();
        triggerScriptLoad(document.head.querySelector(TRACKER_SELECTOR) as HTMLScriptElement | null);

        const recorder = document.head.querySelector(RECORDER_SELECTOR) as HTMLScriptElement | null;
        expect(recorder?.getAttribute('src')).toBe('https://recorders.example.com/custom-recorder.js');
    });

    it('warns and skips the recorder when recorderSrc is not a valid URL', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        VueUmamiPlugin({
            websiteID: 'test-website-id',
            allowLocalhost: true,
            replays: true,
            recorderSrc: 'not a url'
        }).install();

        expect(warn).toHaveBeenCalledWith(expect.stringContaining('Invalid recorderSrc'));
        const tracker = document.head.querySelector(TRACKER_SELECTOR) as HTMLScriptElement | null;
        expect(tracker).not.toBeNull();
        triggerScriptLoad(tracker);
        expect(document.head.querySelector(RECORDER_SELECTOR)).toBeNull();
    });

    it('applies recorderDataAttributes and ignores non-data-* keys', () => {
        VueUmamiPlugin({
            websiteID: 'test-website-id',
            allowLocalhost: true,
            replays: true,
            recorderDataAttributes: {
                'data-host-url': 'https://stats.example.com',
                'host-url': 'https://stats.example.com'
            }
        }).install();
        triggerScriptLoad(document.head.querySelector(TRACKER_SELECTOR) as HTMLScriptElement | null);

        const recorder = document.head.querySelector(RECORDER_SELECTOR) as HTMLScriptElement | null;
        expect(recorder?.getAttribute('data-host-url')).toBe('https://stats.example.com');
        expect(recorder?.getAttribute('host-url')).toBeNull();
    });

    it('protects data-website-id and the recorder marker from recorderDataAttributes', () => {
        VueUmamiPlugin({
            websiteID: 'test-website-id',
            allowLocalhost: true,
            replays: true,
            recorderDataAttributes: {
                'data-website-id': 'should-not-apply',
                'data-umami-plugin-recorder': 'should-not-apply'
            }
        }).install();
        triggerScriptLoad(document.head.querySelector(TRACKER_SELECTOR) as HTMLScriptElement | null);

        const recorder = document.head.querySelector(RECORDER_SELECTOR) as HTMLScriptElement | null;
        expect(recorder?.getAttribute('data-website-id')).toBe('test-website-id');
        expect(recorder?.getAttribute('data-umami-plugin-recorder')).toBe('true');
    });
});