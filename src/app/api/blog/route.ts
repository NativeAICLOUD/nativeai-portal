import db from "@/lib/db";
import { verifyJwtToken } from '@/lib/jwt'
import Blog from "@/models/Blog";
import { guardSubmission } from "@/lib/spam/guard";
import { NextRequest } from "next/server";

export async function GET(req: NextRequest) {
    await db.connect()

    try {
        const blogs = await Blog.find({}).limit(16).populate("authorId")
        return new Response(JSON.stringify(blogs), { status: 200 })
    } catch (error) {
        return new Response(JSON.stringify(null), { status: 500 })
    }
}

export async function POST(req: NextRequest) {
    await db.connect()

    const accessToken = req.headers.get("authorization")
    const token = accessToken ? accessToken?.split(" ")[1] : '';

    const decodedToken: any = verifyJwtToken(token)

    if (!accessToken || !decodedToken) {
        return new Response(JSON.stringify({ error: "unauthorized (wrong or expired token)" }), { status: 403 })
    }

    const guard = await guardSubmission(req, { form: 'blog', email: String(decodedToken.email) })
    if (guard.action === 'deny') return guard.response

    try {
        const body = await req.json()
        const newBlog = await Blog.create(body)

        return new Response(JSON.stringify(newBlog), { status: 201 })
    } catch (error) {
        return new Response(JSON.stringify(null), { status: 500 })
    }
}
