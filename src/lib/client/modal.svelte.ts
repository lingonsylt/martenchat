import type { Component } from "svelte";

// TODO get rid of any type
interface Modal {
	component: Component<any> | null;
	props: Record<string, any>;
	closable: boolean;
}

let modal: Modal = $state({
	component: null,
	props: {},
	closable: true
});

export const getModal = () => modal

export const openModal = <P extends Record<string, any>>(component: Component<P>, props?: P, closable: boolean = true) => {
	modal = { component, props: props ?? {}, closable };
};

export const closeModal = () => {
	modal = { component: null, props: {}, closable: true };
};
