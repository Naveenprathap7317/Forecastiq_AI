import React, { useState } from "react";
import {
  DatabaseZap,
  Mail,
  Lock,
  ArrowRight,
  Eye,
  EyeOff,
  ShieldAlert,
  CheckCircle2,
} from "lucide-react";

import {
  login,
  register
} from "../api";


export default function Auth({ onLoginSuccess }) {


  const [isLogin,setIsLogin] = useState(true);

  const [username,setUsername] = useState("");

  const [password,setPassword] = useState("");

  const [showPassword,setShowPassword] = useState(false);

  const [loading,setLoading] = useState(false);

  const [error,setError] = useState("");

  const [success,setSuccess] = useState("");




  const handleSubmit = async(e)=>{

    e.preventDefault();

    setError("");
    setSuccess("");



    if(!username || !password){

      setError(
        "Username and password required"
      );

      return;

    }



    try{

      setLoading(true);


      let result;


      if(isLogin){

        result = await login(
          username,
          password
        );

      }
      else{

        result = await register({
          username: username,
          password
        });

      }



      console.log(
        "AUTH RESPONSE:",
        result
      );



      if(result.token){


        sessionStorage.setItem(
          "token",
          result.token
        );


        // Session persistence (under the correct "forecastiq_user"
        // key) is handled by App.jsx's handleLoginSuccess, called via
        // onLoginSuccess below — writing it here too under a
        // different, leftover key name only created a second,
        // unread copy.


        setSuccess(
          isLogin
          ?
          "Login successful"
          :
          "Registration successful"
        );



        setTimeout(()=>{

          onLoginSuccess(
            result.user
          );

        },500);



      }



    }
    catch(err){

      console.error(err);

      setError(
        err.message ||
        "Authentication failed"
      );

    }
    finally{

      setLoading(false);

    }

  };





return (

<div className="
min-h-screen
flex
items-center
justify-center
bg-slate-950
text-white
">


<div className="
w-full
max-w-md
bg-slate-900
border
border-slate-800
rounded-2xl
p-8
">


<div className="flex justify-center mb-6">

<div className="
bg-blue-600
p-4
rounded-xl
">

<DatabaseZap size={35}/>

</div>

</div>



<h1 className="
text-3xl
font-bold
text-center
">

ForecastIQ AI

</h1>


<p className="
text-center
text-slate-400
mt-2
mb-8
">

{
isLogin
?
"Login to dashboard"
:
"Create new account"
}

</p>




{
error &&

<div className="
flex
gap-2
items-center
bg-red-500/10
border
border-red-500/30
p-3
rounded-lg
mb-4
text-red-300
">

<ShieldAlert size={18}/>

{error}

</div>

}



{
success &&

<div className="
flex
gap-2
items-center
bg-green-500/10
border
border-green-500/30
p-3
rounded-lg
mb-4
text-green-300
">

<CheckCircle2 size={18}/>

{success}

</div>

}





<form
onSubmit={handleSubmit}
className="space-y-5"
>


<div>

<label>
Username
</label>


<div className="relative">


<Mail
className="
absolute
left-3
top-3
text-slate-500
"
/>



<input

type="text"

placeholder="test@test.com"

value={username}

onChange={
e=>setUsername(e.target.value)
}

className="
w-full
mt-2
p-3
pl-10
bg-slate-800
rounded-xl
border
border-slate-700
"
/>


</div>

</div>





<div>


<label>
Password
</label>


<div className="relative">


<Lock
className="
absolute
left-3
top-3
text-slate-500
"
/>


<input

type={
showPassword
?
"text"
:
"password"
}

placeholder="123456"

value={password}

onChange={
e=>setPassword(e.target.value)
}


className="
w-full
mt-2
p-3
pl-10
pr-10
bg-slate-800
rounded-xl
border
border-slate-700
"

/>



<button

type="button"

onClick={
()=>setShowPassword(!showPassword)
}

className="
absolute
right-3
top-3
"

>

{
showPassword
?
<EyeOff size={18}/>
:
<Eye size={18}/>
}

</button>



</div>


</div>





<button

disabled={loading}

className="
w-full
bg-blue-600
hover:bg-blue-700
p-3
rounded-xl
flex
justify-center
items-center
gap-2
font-semibold
"

>

{
loading
?
"Processing..."
:
isLogin
?
"Login"
:
"Register"
}


{
!loading &&
<ArrowRight size={18}/>
}


</button>



</form>





<button

onClick={()=>{

setIsLogin(!isLogin);
setError("");

}}

className="
w-full
mt-6
text-blue-400
"

>

{
isLogin
?
"Create account"
:
"Already have account? Login"
}

</button>




</div>


</div>


);

}