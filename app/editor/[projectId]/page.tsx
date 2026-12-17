import React from "react";
import BookStudioWorkspace from "@/components/studio/BookStudioWorkSpace";


interface EditorPageProps {
	params: Promise<{ projectId: string }>;
}

export default async function ProjectEditorPage({ params }: EditorPageProps) {
	const { projectId } = await params;

	return <BookStudioWorkspace projectId={projectId} />;
}
