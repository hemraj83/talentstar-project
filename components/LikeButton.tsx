"use client"

import { useState } from "react"

export default function LikeButton(){

const [liked,setLiked] = useState(false)
const [count,setCount] = useState(0)

function like(){

setLiked(!liked)
setCount(count + 1)

}

return(

<div onClick={like} className="icon">

{liked ? "❤️" : "🤍"}

<div>{count}</div>

</div>

)

}