"""Run directly against local.mjs only. Provision and remove a temporary dashboard test user."""

if __name__ == "__main__":
    import secrets, os, subprocess, pathlib
    from backend.db import connect, ph, add, one

    os.environ["DATABASE_URL"] = (
        "postgresql://postgres:"
        + pathlib.Path(".local/dbpass").read_text()
        + "@127.0.0.1:55484/postgres"
    )
    password = secrets.token_urlsafe(24)
    email = secrets.token_hex(12) + "@example.com"
    with connect() as c:
        assert one(c, "select demo from environment")["demo"]
        uid = add(
            c, "users", email=email, password=ph.hash(password), role="Super Admin"
        )["id"]
    try:
        subprocess.run(
            [
                "node",
                "-e",
                """
  const {chromium}=require('playwright-core')
  ;(async()=>{
  const b=await chromium.launch({channel:'chrome'})
  try{
   const p=await b.newPage({viewport:{width:1420,height:960}})
   p.setDefaultTimeout(12000)
   p.on('pageerror',e=>console.log(e.message))
   await p.goto((process.env.TEST_URL||'http://127.0.0.1:3000')+'/admin')
   await p.fill('[name=email]',process.env.DEMO_LOGIN)
   await p.fill('[name=password]',process.env.DEMO_SECRET)
   await p.getByText('Continue').click()
   await p.waitForSelector('.stats')
   await p.locator('aside').getByText('products',{exact:true}).click()
   await p.getByText('Edit',{exact:true}).first().click()
   await p.waitForSelector('[name="detail.Ingredients"]')
   await p.getByText('Cancel',{exact:true}).click()
   await p.locator('aside').getByText('website settings',{exact:true}).click()
   await p.getByPlaceholder('Filter records').fill('contactsApproved')
   await p.getByText('contactsApproved',{exact:true}).waitFor()
   console.log('Dashboard login, navigation, food details, settings OK')
  }finally{await b.close()}
  })()
  """,
            ],
            env={**os.environ, "DEMO_LOGIN": email, "DEMO_SECRET": password},
            check=True,
        )
    finally:
        with connect() as c:
            c.execute("delete from users where id=%s and email=%s", (uid, email))
