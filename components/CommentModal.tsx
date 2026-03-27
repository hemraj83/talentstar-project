"use client"

import { useState } from "react"

export default function CommentModal(){

const [open,setOpen] = useState(false)

return(

<>

<div className="icon" onClick={()=>setOpen(true)}>💬</div>

{open && (

<div className="comment-modal">

<h3>Comments</h3>

<input placeholder="Write comment"/>

<button onClick={()=>setOpen(false)}>Close</button>

</div>

)}

</>

)

}