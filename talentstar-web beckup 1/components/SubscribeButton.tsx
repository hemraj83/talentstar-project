"use client"

import { useState } from "react"

export default function SubscribeButton(){

const [sub,setSub] = useState(false)

return(

<button
onClick={()=>setSub(!sub)}
className="subscribe-btn"
>

{sub ? "Subscribed" : "Subscribe"}

</button>

)

}