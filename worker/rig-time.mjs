// recorded_at = when the user entered it (device, for offline entries). synced_at = server receive time.
export function stamps(request){
 const now=Date.now(),raw=request.headers.get('X-Recorded-At')||'',t=Date.parse(raw);
 const ok=t<=now+3e5&&t>=now-30*864e5; // false for missing or implausible device time
 return {recorded_at:new Date(ok?Math.min(t,now):now).toISOString(),synced_at:new Date(now).toISOString(),...(raw&&!ok?{device_time:raw.slice(0,30)}:{})};
}
