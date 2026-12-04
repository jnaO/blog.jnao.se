import { cache } from 'react'
import { getPost } from '@/posts/loader'

export const loadPost = cache(getPost)
