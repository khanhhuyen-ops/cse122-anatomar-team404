import { validateMagic } from "./validation.ts";
import curatedMedia from "./curated-media.json" with { type: "json" };

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

Deno.test("Edge auth, signed transfers, upload verification and R2 cleanup", async () => {
  const values: Record<string, string> = {
    SUPABASE_URL: "https://supabase.example.test",
    SUPABASE_ANON_KEY: "fixture-anon",
    SUPABASE_SERVICE_ROLE_KEY: "fixture-service",
    R2_BUCKET_NAME: "fixture-bucket",
    R2_ACCOUNT_ID: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    R2_ACCESS_KEY_ID: "fixture-parent",
    R2_SECRET_ACCESS_KEY: "fixture-parent-secret",
    R2_CLEANUP_TOKEN: "fixture-scheduler-token",
    R2_CURATED_PUBLISH_TOKEN: "fixture-release-token",
  };
  const previous = Object.fromEntries(Object.keys(values).map((key) => [key, Deno.env.get(key)]));
  for (const [key, value] of Object.entries(values)) Deno.env.set(key, value);
  // Import after configuring settings captured at startup.
  const { handle: handler } = await import("./handler.ts?fixture");
  const originalFetch = globalThis.fetch;
  const calls: { pathname: string; body?: Record<string, unknown> }[] = [];
  let replyRole = "teacher";
  let objectKey = "";
  let validBytes = false;
  let putLinkExpired = false;
  const textbookId = "0e26a8c9-51f0-4656-af33-2aea59d05032";
  const textbookKey = "resources/pdf/2026-12/00000000-0000-4000-8000-000000000844.pdf";
  let textbookVisible = false;
  let textbookMatches = false;
  let bundleVisible = false;
  const diagram = curatedMedia.find(({ id }) => id === "asset.cloud.thorax");
  assert(diagram, "Missing curated thorax");
  const diagramBytes = new TextEncoder().encode((await Deno.readTextFile(
    new URL("../../../assets/organ-svg/thorax.svg", import.meta.url),
  )).replaceAll("\r\n", "\n"));
  let validDiagram = false;
  let diagramRow: { r2_key: string | null; r2_sha256: string | null } = { r2_key: null, r2_sha256: null };
  globalThis.fetch = async (req, init) => {
    const request = new Request(req, init);
    const { hostname, pathname, searchParams } = new URL(request.url);
    if (hostname.endsWith(".r2.cloudflarestorage.com")) {
      calls.push({ pathname: `r2:${request.method}` });
      if (request.method === "HEAD") {
        if (pathname.endsWith("/" + textbookKey)) {
          return new Response(null, { headers: {
            "Content-Length": textbookMatches ? "61631537" : "128", "Content-Type": "application/pdf",
          } });
        }
        return new Response(null, { headers: { "Content-Length": "128", "Content-Type": "model/gltf-binary" } });
      }
      if (request.method === "GET") {
        if (pathname.includes("/resources/curated/")) {
          const bytes = diagramBytes.slice();
          if (!validDiagram) bytes[0] ^= 1;
          return new Response(bytes, { headers: {
            "Content-Type": "image/svg+xml",
          } });
        }
        assert(request.headers.get("range") === "bytes=0-15", "Download check is not bounded to the header");
        const bytes = new Uint8Array(16);
        if (validBytes) bytes.set([103, 108, 84, 70, 2]);
        return new Response(bytes, { status: 206, headers: { "Content-Length": "16" } });
      }
      if (request.method === "DELETE") return new Response(null, { status: 204 });
    }
    calls.push({ pathname, body: request.method === "POST" ? await request.json() : undefined });
    if (pathname === "/auth/v1/user") {
      if (request.headers.get("authorization") !== "Bearer fixture-jwt") {
        return Response.json({ message: "Invalid user token" }, { status: 401 });
      }
      return Response.json({
        id: "00000000-0000-4000-8000-000000000001",
        aud: "authenticated",
        role: "authenticated",
      });
    }
    if (pathname.endsWith("/profiles")) return Response.json({ role: replyRole, is_active: true });
    if (pathname.endsWith("/organ_models")) {
      assert(searchParams.get("id") === "eq.asset.cloud.thorax" &&
        searchParams.get("status") === "eq.ready" && searchParams.get("public_use_allowed") === "eq.true",
      "Curated object lookup must be scoped to ready approved asset");
      if (request.method === "PATCH") {
        diagramRow = await request.json();
        return Response.json({ id: diagram.id });
      }
      return Response.json(diagramRow);
    }
    if (pathname.endsWith("/resources")) {
      if (searchParams.get("id") === "eq." + textbookId) {
        assert(request.headers.get("authorization") === "Bearer fixture-jwt", "Textbook read did not use caller's RLS");
        return textbookVisible
          ? Response.json({ storage_provider: "r2", resource_type: "pdf", object_key: textbookKey })
          : Response.json(null);
      }
      return Response.json({ storage_provider: "r2", object_key: objectKey });
    }
    if (pathname.endsWith("/rpc/cloud_can_read_model_bundle_file")) {
      assert(request.headers.get("authorization") === "Bearer fixture-jwt", "Bundle access did not use the caller JWT");
      return Response.json(bundleVisible);
    }
    if (pathname.endsWith("/resource_objects")) {
      if (request.method === "DELETE") return new Response(null, { status: 204 });
      if (searchParams.get("state") === "eq.deleting") {
        return Response.json([{
          object_key: objectKey,
          put_expires_at: new Date(Date.now() + (putLinkExpired ? -60_000 : 60_000)).toISOString(),
        }]);
      }
      return Response.json({ mime_type: "model/gltf-binary", file_size: 128, resource_type: "glb" });
    }
    if (pathname.endsWith("/rpc/r2_resource_cleanup")) {
      return Response.json([{
        object_key: objectKey,
        put_expires_at: new Date(Date.now() + (putLinkExpired ? -60_000 : 60_000)).toISOString(),
      }]);
    }
    if (pathname.endsWith("/rpc/r2_resource_change")) {
      switch (calls.at(-1)?.body?.p_action) {
        case "reserve":
          return Response.json({ reserved: true });
        case "save":
          return Response.json({ resource: { object_key: objectKey }, keys: [] });
        case "delete":
          return Response.json({ deleted: true, keys: [objectKey] });
      }
    }
    throw new Error("Unexpected fixture route " + pathname);
  };
  const id = "00000000-0000-4000-8000-000000000101";
  const file = { name: "sample.glb", mime: "model/gltf-binary", size: 128 };
  function invoke(body: unknown, options: {
    signedIn?: boolean;
    origin?: string;
    token?: string;
    serverSide?: boolean;
    publishToken?: string;
  } = {}) {
    return handler(
      new Request("https://edge.example.test", {
        method: "POST",
        body: JSON.stringify(body),
        headers: {
          ...(options.serverSide ? {} : { Origin: options.origin || "https://vtkh.cloud" }),
          ...(options.publishToken ? { "X-R2-Curated-Publish-Token": options.publishToken } : {}),
          "Content-Type": "application/json",
          ...(options.signedIn === false ? {} : { Authorization: `Bearer ${options.token ?? "fixture-jwt"}` }),
        },
      }),
    );
  }
  try {
    assert(
      (await invoke({ action: "session" }, { signedIn: false })).status === 401,
      "Anonymous request succeeded",
    );
    assert(
      (await invoke({ action: "session" }, { origin: "https://unrelated.example.test" })).status === 403,
      "Origin accepted",
    );
    replyRole = "student";
    assert(
      (await invoke({ action: "presign-upload", id, file })).status === 403,
      "Student received upload authorization",
    );
    assert(
      (await invoke({ action: "delete-object", objectKey: "resources/invalid" })).status === 403,
      "Student reached deletion",
    );
    replyRole = "teacher";
    for (
      const invalid of [
        { ...file, name: "unsafe.svg", mime: "image/svg+xml" },
        { ...file, name: "unsafe.html", mime: "text/html" },
        { ...file, size: 150 * 1024 ** 2 + 1 },
      ]
    ) {
      assert(
        (await invoke({ action: "presign-upload", id, file: invalid })).status === 422,
        "Invalid upload accepted",
      );
    }
    assert(
      !calls.some(({ body }) => body?.p_action === "reserve"),
      "Invalid upload created an upload reservation",
    );

    const result = await invoke({ action: "presign-upload", id, file });
    const ticket = await result.json();
    assert(result.status === 200, "Expected successful presign: " + ticket.message);
    const signed = new URL(ticket.uploadUrl);
    assert(
      signed.searchParams.get("X-Amz-Credential")?.startsWith("fixture-parent/"),
      "Cloudflare signing key identifier missing",
    );
    assert(signed.searchParams.get("X-Amz-Expires") === "300", "Upload URL expiry differs");
    assert(!JSON.stringify(ticket).includes("fixture-parent-secret"), "Signing secret leaked");
    assert(signed.pathname.endsWith("/" + ticket.objectKey), "Upload URL targets a different object");
    for (const header of ["content-length", "content-type", "if-none-match"]) {
      assert(
        signed.searchParams.get("X-Amz-SignedHeaders")?.split(";").includes(header),
        `Missing signed header: ${header}`,
      );
    }
    assert(calls.some(({ pathname }) => pathname.endsWith("/rpc/r2_resource_change")), "Ticket was not reserved");

    objectKey = ticket.objectKey;
    const save = {
      action: "save-resource",
      id,
      title: "GLB fixture",
      resourceType: "glb",
      status: "published",
      objectKey,
    };
    assert((await invoke(save)).status === 422, "R2 bytes with wrong format were accepted");
    assert(!calls.some(({ body }) => body?.p_action === "save"), "Invalid content reached the database");
    validBytes = true;
    assert((await invoke(save)).status === 200, "Verified R2 object was not committed");
    assert(
      calls.findIndex(({ body }) => body?.p_action === "save") >
        calls.findLastIndex(({ pathname }) => pathname === "r2:GET"),
      "Metadata was saved before checking the object",
    );

    replyRole = "student";
    const readBook = { action: "read-resource", id: textbookId, inline: true };
    assert((await invoke(readBook, { signedIn: false })).status === 401, "Anonymous user could sign the textbook");
    assert((await invoke(readBook)).status === 404, "Textbook outside caller's scope was signed");
    textbookVisible = true;
    assert((await invoke(readBook)).status === 404, "Wrong textbook object was signed");
    textbookMatches = true;
    const book = await invoke(readBook);
    assert(book.status === 200, "Authorized textbook could not be opened");
    const bookUrl = new URL((await book.json()).url);
    assert(bookUrl.pathname.endsWith("/" + textbookKey), "Textbook URL targets a different object");
    assert(bookUrl.searchParams.get("response-content-disposition") === "inline", "Textbook opens as a download");
    assert(bookUrl.searchParams.get("X-Amz-Expires") === "1800", "Textbook reading URL expires too early");

    const modelBundle = { action: "read-model-bundle", id, bundleId: "bundle-fixture", versionId: "version-fixture" };
    assert((await invoke(modelBundle, { signedIn: false })).status === 401, "Anonymous bundle request succeeded");
    assert((await invoke(modelBundle)).status === 404, "Bundle was signed outside the caller's scope");
    bundleVisible = true;
    const bundle = await invoke(modelBundle);
    assert(bundle.status === 200 && new URL((await bundle.json()).url).pathname.endsWith("/" + objectKey),
      "Approved bundle did not receive its signed R2 object");

    const read = await invoke({ action: "read-resource", id });
    assert(read.status === 200, "Published resource cannot be read");
    const download = new URL((await read.json()).url);
    assert(
      download.searchParams.get("X-Amz-Credential")?.startsWith("fixture-parent/"),
      "Download signing key identifier missing",
    );
    assert(download.pathname.endsWith("/" + objectKey), "Download URL targets a different object");
    assert(!download.href.includes("fixture-parent-secret"), "Download signing secret leaked");
    assert(
      (await invoke({ action: "delete-resource", id, revision: 1 })).status === 403,
      "Student reached resource deletion",
    );

    replyRole = "teacher";
    const deleted = await invoke({ action: "delete-resource", id, revision: 1 });
    assert(
      deleted.status === 200 && (await deleted.json()).cleanup.pending === 1,
      "Active PUT ticket was not retained",
    );
    assert(!calls.some(({ pathname }) => pathname === "r2:DELETE"), "Deleted file while PUT link active");
    putLinkExpired = true;
    const scheduled = { token: "fixture-scheduler-token" };
    const cleanup = await invoke({ action: "cleanup" }, scheduled);
    assert(
      calls.some(({ pathname, body }) => pathname.endsWith("/rpc/r2_resource_cleanup") && body?.p_actor === null),
      "Scheduled cleanup did not use the all-owners queue",
    );
    assert(
      (await invoke({ action: "session" }, scheduled)).status === 401,
      "Scheduler token reached the user session endpoint",
    );
    assert(cleanup.status === 200 && (await cleanup.json()).removed === 1, "Expired object was not removed");
    assert(
      calls.findIndex(({ body }) => body?.p_action === "delete") <
        calls.findIndex(({ pathname }) => pathname === "r2:DELETE"),
      "R2 delete started before DB deletion was committed",
    );

    const publish = { token: "fixture-service" };
    const curated = (action: string) => ({ action, id: diagram.id });
    const readDiagram = () => handler(new Request("https://edge.example.test?media=" + diagram.id));
    assert((await readDiagram()).status === 404, "Unpublished SVG is readable");
    assert((await invoke(curated("curated-ticket"))).status === 403, "Browser token obtained a curated upload");
    assert((await invoke(curated("curated-ticket"), {
      serverSide: true, publishToken: "wrong-token",
    })).status === 403, "Incorrect release token was accepted");
    assert((await invoke(curated("curated-ticket"), {
      publishToken: "fixture-release-token",
    })).status === 403, "Release token was accepted from a browser origin");
    const seed = await invoke(curated("curated-ticket"), {
      serverSide: true, publishToken: "fixture-release-token",
    });
    assert(seed.status === 200, "Curated script cannot reserve approved SVG");
    const svgTicket = await seed.json();
    assert(svgTicket.key.endsWith(diagram.sha256 + ".svg") && svgTicket.mime === "image/svg+xml", "Invalid SVG ticket");
    assert((await invoke(curated("curated-verify"), publish)).status === 422, "Wrong SVG checksum was accepted");
    assert(diagramRow.r2_key === null, "Invalid SVG changed the database");
    validDiagram = true;
    assert((await invoke(curated("curated-verify"), publish)).status === 200, "Correct SVG failed verification");
    const signedRead = await readDiagram();
    assert(signedRead.status === 200 && (await signedRead.json()).sha256 === diagram.sha256, "Approved SVG is not readable");
    const repeated = await invoke(curated("curated-ticket"), publish);
    assert((await repeated.json()).published === true, "Curated seed is not repeatable");
  } finally {
    globalThis.fetch = originalFetch;
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) Deno.env.delete(key);
      else Deno.env.set(key, value);
    }
  }
});

Deno.test("Uploaded file signatures", () => {
  const bytes = new Uint8Array([103, 108, 84, 70, 2, 0, 0, 0, 20, 0, 0, 0]);
  assert(validateMagic("model/gltf-binary", bytes), "Valid GLB signature rejected");
  assert(
    !validateMagic("model/gltf-binary", new TextEncoder().encode("<html>")),
    "Invalid GLB signature accepted",
  );
});
