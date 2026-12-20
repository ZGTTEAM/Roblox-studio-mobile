-- ZGT Studio Companion - Roblox Studio plugin bridge (MVP)
-- Configure BRIDGE_URL and BRIDGE_TOKEN on your trusted local server.
-- Never publish the token or commit a real token to source control.

local HttpService = game:GetService("HttpService")
local Selection = game:GetService("Selection")
local ChangeHistoryService = game:GetService("ChangeHistoryService")

local BRIDGE_URL = "http://127.0.0.1:3000"
local BRIDGE_TOKEN = "SET_THIS_LOCALLY"
local POLL_SECONDS = 2

local function request(method, path, body)
  local headers = { ["x-zgt-bridge-token"] = BRIDGE_TOKEN }
  local options = {
    Url = BRIDGE_URL .. path,
    Method = method,
    Headers = headers,
  }
  if body then
    options.Headers["Content-Type"] = "application/json"
    options.Body = HttpService:JSONEncode(body)
  end
  return HttpService:RequestAsync(options)
end

local function getSelectionSnapshot()
  local result = {}
  for _, instance in ipairs(Selection:Get()) do
    table.insert(result, {
      id = instance:GetDebugId(0),
      name = instance.Name,
      className = instance.ClassName,
    })
  end
  return result
end

local function handleCommand(command)
  local action = command.action
  if action == "get-selection" then
    return
  end
  local target
  for _, instance in ipairs(game:GetDescendants()) do
    if instance:GetDebugId(0) == command.objectId then
      target = instance
      break
    end
  end
  if not target then return end

  if action == "select-object" then
    Selection:Set({ target })
  elseif action == "duplicate-object" then
    ChangeHistoryService:SetWaypoint("Before ZGT duplicate")
    local clone = target:Clone()
    clone.Parent = target.Parent
    ChangeHistoryService:SetWaypoint("ZGT duplicate")
    Selection:Set({ clone })
  elseif action == "delete-object" then
    ChangeHistoryService:SetWaypoint("Before ZGT delete")
    target:Destroy()
    ChangeHistoryService:SetWaypoint("ZGT delete")
  elseif action == "move-object" and target:IsA("BasePart") then
    local p = command.position
    target.Position = Vector3.new(p.x, p.y, p.z)
  end
end

while true do
  local ok, response = pcall(function()
    return request("GET", "/api/plugin/poll")
  end)
  if ok and response.Success then
    local decodedOk, payload = pcall(function()
      return HttpService:JSONDecode(response.Body)
    end)
    if decodedOk and type(payload.commands) == "table" then
      for _, command in ipairs(payload.commands) do
        pcall(handleCommand, command)
      end
    end
    pcall(function()
      request("POST", "/api/plugin/state", {
        placeName = game.Name,
        selection = getSelectionSnapshot(),
      })
    end)
  end
  task.wait(POLL_SECONDS)
end