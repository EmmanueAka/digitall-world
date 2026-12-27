import {createClient} from "@/utils/supabase/client";
import {NextResponse} from "next/server";
import {deleteR2File} from "@/lib/r2Storage";


export async function POST(req: Request){
    try {
        const { urls } = (await req.json()) as { urls?:(string | null | undefined)[]}

        const supabase = await createClient();
        const {
            data: { user},
        } = await supabase.auth.getUser();

        if(!user){
            return NextResponse.json({error: "Unauthrized"}, {status: 401})
        }

        const publicBase = (process.env.NEXT_PUBLIC_BASE_URL || "").replace(/\/+$/, "");
        const validUrls = (urls || []).filter((u): u is string => Boolean(u));

        for (const fileUrl of validUrls){
            if (publicBase && fileUrl.startsWith(publicBase)){
                const objectKey = fileUrl.slice(publicBase.length + 1);

                if(objectKey.startsWith(`users/${user.id}/`)){
                    await deleteR2File(objectKey)
                }
            }
        }

        return NextResponse.json({ deleted: true})
    }catch (error) {
        console.log("Unable to delete file", error)
        return NextResponse.json({error: "Failed to Delete R2 assets"}, {status: 500});
    }
}