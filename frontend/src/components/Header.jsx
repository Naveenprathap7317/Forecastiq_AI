import React from "react";
import {
  Menu,
  LogOut
} from "lucide-react";


export default function Header({
  user,
  onLogout,
  onSidebarToggle
}) {


  const displayName =
    user?.name ||
    user?.username ||
    user?.email ||
    "User";


  const email =
    user?.email ||
    user?.username ||
    "";


  const initials = displayName
    .toString()
    .split("@")[0]
    .split(" ")
    .map(word => word[0])
    .join("")
    .substring(0,2)
    .toUpperCase();



  return (

<header className="
h-16
border-b
border-slate-200
dark:border-slate-800
bg-white
dark:bg-slate-950
flex
items-center
justify-between
px-6
">


{/* LEFT */}

<div className="flex items-center gap-4">


<button
onClick={onSidebarToggle}
className="
lg:hidden
p-2
rounded-lg
hover:bg-slate-100
dark:hover:bg-slate-800
"
>

<Menu size={22}/>

</button>


<div>

<h2 className="
font-bold
text-lg
">

ForecastIQ AI

</h2>


<p className="
text-xs
text-slate-500
">

AI Forecast Dashboard

</p>


</div>


</div>





{/* RIGHT */}

<div className="
flex
items-center
gap-4
">


{/* User */}


<div className="
flex
items-center
gap-3
">


<div className="
w-10
h-10
rounded-full
bg-blue-600
text-white
flex
items-center
justify-center
font-bold
">

{initials}


</div>




<div className="hidden md:block">


<p className="
font-semibold
text-sm
">

{displayName}

</p>


<p className="
text-xs
text-slate-500
">

{email}

</p>


</div>




<button

onClick={onLogout}

className="
p-2
rounded-lg
hover:bg-red-100
text-red-500
"

>

<LogOut size={20}/>

</button>



</div>


</div>


</header>


  );

}