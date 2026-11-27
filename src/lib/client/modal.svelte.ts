import type { Component } from "svelte";

// TODO get rid of any type
interface Modal {
	component: Component<any> | null;
	props: Record<string, any>;
}

let modal: Modal = $state({
	component: null,
	props: {}
});

export const getModal = () => modal

export const openModal = <P extends Record<string, any>>(component: Component<P>, props?: P) => {
	modal = { component, props: props ?? {} };
};

export const closeModal = () => {
	modal = { component: null, props: {} };
};
