"use client";

import React from "react";
import { usePathname } from "next/navigation";
import Header from "@/components/Header";

export default function ConditionalHeader() {
	const pathname = usePathname();

	// Hide the general header on all /editor routes (e.g., /editor/new, /editor/quantum-horizon)
	const isEditorialPage = pathname?.startsWith("/editor");

	if (isEditorialPage) {
		return null;
	}

	return <Header />;
}
