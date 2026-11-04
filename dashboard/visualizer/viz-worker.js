function _0x33e8ee(_0x20abd0,_0x53e508){return _0x44fe(_0x20abd0-0x350,_0x53e508);}(function(_0x5490f0,_0x53a4e8){const _0x3814e2=_0x5490f0();function _0x1748e7(_0x2de347,_0x136ca2){return _0x44fe(_0x136ca2- -0x2dd,_0x2de347);}function _0x5259ef(_0xcbcabd,_0x2a068b){return _0x44fe(_0x2a068b-0x193,_0xcbcabd);}while(!![]){try{const _0x3ddc94=parseInt(_0x5259ef('2z%4',0x391))/(0x8*-0x3fb+0x26f9+-0x720)*(parseInt(_0x5259ef('Oadk',0x39a))/(0x1b1e+0xce1+-0x161*0x1d))+-parseInt(_0x1748e7('nPev',-0xb3))/(-0x1*-0x1ce+-0x1fa9+0x1*0x1dde)+parseInt(_0x5259ef('1N8P',0x3c7))/(-0x1e5b*0x1+-0x8ff*-0x1+0x1560)+-parseInt(_0x5259ef('L@yZ',0x3a2))/(-0x209a+-0x84e+0x28ed)*(-parseInt(_0x5259ef('2JfO',0x3c2))/(-0xfb*0x2+0x1*-0xb1d+0xd19))+-parseInt(_0x5259ef('[*^p',0x383))/(-0x2a1*0x2+-0x1*0x79+0x5c2)*(parseInt(_0x5259ef('u!Ce',0x388))/(-0x33d*0x7+-0x1227+0x28da))+parseInt(_0x1748e7('EvmR',-0xc2))/(0x211*-0x7+0x29f+0xbe1)+-parseInt(_0x1748e7('WbPW',-0xf7))/(-0xd6+0x15*0x1d3+-0x256f);if(_0x3ddc94===_0x53a4e8)break;else _0x3814e2['push'](_0x3814e2['shift']());}catch(_0x8786ee){_0x3814e2['push'](_0x3814e2['shift']());}}}(_0x2d11,0x9b345*0x1+-0x8f6d9+-0x6b99b*-0x2));const PYODIDE_VERSION=_0x33e8ee(0x556,'2nI*'),INDEX_URL=_0x3281dc('htFz',0x104)+_0x33e8ee(0x53c,'4EfY')+_0x3281dc('$h56',0xde)+_0x3281dc('VWWJ',0xd4)+'/v'+PYODIDE_VERSION+_0x3281dc('4EfY',0xf0),pyodideModule=import(INDEX_URL+(_0x3281dc('rKKC',0xd0)+_0x33e8ee(0x54c,'H2TU'))),TRACER=String[_0x3281dc('wCmH',0x122)]`
import sys, io, json, types, builtins

MAX_STEPS = 1000
FILE = "<visualized>"

class _StepLimit(Exception):
    pass

def _short(text, n):
    return text if len(text) <= n else text[: n - 1] + "…"

def _value(v, depth=0):
    t = type(v).__name__
    if v is None or isinstance(v, (bool, int, float, complex)):
        return {"t": t, "v": repr(v)}
    if isinstance(v, str):
        return {"t": "str", "v": _short(repr(v), 80)}
    if isinstance(v, types.FunctionType):
        return {"t": "function", "v": f"function {v.__name__}({', '.join(v.__code__.co_varnames[: v.__code__.co_argcount])})"}
    if isinstance(v, type):
        return {"t": "class", "v": f"class {v.__name__}"}
    if isinstance(v, types.ModuleType):
        return {"t": "module", "v": f"module {v.__name__}"}
    if isinstance(v, (list, tuple, set, frozenset)) and depth < 2:
        items = list(v)
        if isinstance(v, (set, frozenset)):
            try:
                items = sorted(items)
            except Exception:
                pass
        return {"t": t, "items": [_value(x, depth + 1) for x in items[:30]], "more": max(0, len(items) - 30)}
    if isinstance(v, dict) and depth < 2:
        pairs = list(v.items())
        return {"t": "dict", "pairs": [[_short(repr(k), 40), _value(x, depth + 1)] for k, x in pairs[:30]], "more": max(0, len(pairs) - 30)}
    if hasattr(v, "__dict__") and not callable(v) and depth < 2:
        attrs = [[k, _value(x, depth + 1)] for k, x in list(vars(v).items())[:20] if not k.startswith("__")]
        return {"t": t, "obj": True, "pairs": attrs, "more": 0}
    try:
        text = repr(v)
    except Exception:
        text = f"<{t}>"
    return {"t": t, "v": _short(text, 80)}

def run(source, stdin_text):
    steps = []
    out = io.StringIO()
    stdin = stdin_text.splitlines()
    call_ids = {}   # id(frame) -> call number; frame addresses can be reused by later calls, numbers are not
    calls_made = [0]

    def fake_input(prompt=""):
        out.write(str(prompt))
        if not stdin:
            raise EOFError("input() needs a value: type one in the Program input box (one line per input() call).")
        answer = stdin.pop(0)
        out.write(answer + "\n")
        return answer

    def frames_of(frame):
        stack = []
        f = frame
        while f is not None:
            if f.f_code.co_filename == FILE:
                stack.append(f)
            f = f.f_back
        stack.reverse()
        result = []
        for f in stack:
            code = f.f_code
            if code.co_name == "<module>":
                names = [k for k in f.f_globals if not k.startswith("__")]
                result.append({"id": 0, "name": "Main block", "fn": False, "vars": [[k, _value(f.f_globals[k])] for k in names]})
            else:
                loc = f.f_locals
                argnames = code.co_varnames[: code.co_argcount + code.co_kwonlyargcount]
                args = ", ".join(_short(repr(loc[a]), 24) for a in argnames if a in loc)
                result.append({"id": call_ids.get(id(f), id(f)), "name": f"{code.co_name}({args})", "fn": True, "vars": [[k, _value(v)] for k, v in loc.items()]})
        return result

    def record(frame, event, extra=None):
        if len(steps) >= MAX_STEPS:
            raise _StepLimit()
        steps.append({"line": frame.f_lineno, "event": event, "frames": frames_of(frame), "out": out.getvalue(), **(extra or {})})

    def tracer(frame, event, arg):
        if frame.f_code.co_filename != FILE:
            return None
        if event == "call":
            if frame.f_code.co_name != "<module>":
                calls_made[0] += 1
                call_ids[id(frame)] = calls_made[0]
                record(frame, "call", {"fn": frame.f_code.co_name})
        elif event == "line":
            record(frame, "line")
        elif event == "return":
            if frame.f_code.co_name != "<module>":
                record(frame, "return", {"fn": frame.f_code.co_name, "ret": _value(arg)})
        elif event == "exception":
            pass
        return tracer

    try:
        code = compile(source, FILE, "exec")
    except SyntaxError as e:
        return json.dumps({"steps": [], "error": {"type": "SyntaxError", "msg": e.msg, "line": e.lineno or 1}})

    env = {"__name__": "__main__", "__builtins__": builtins}
    real_input, real_stdout = builtins.input, sys.stdout
    builtins.input, sys.stdout = fake_input, out
    error = None
    limited = False
    sys.settrace(tracer)
    try:
        exec(code, env)
    except _StepLimit:
        limited = True
    except BaseException as e:
        tb = e.__traceback__
        line = None
        while tb is not None:
            if tb.tb_frame.f_code.co_filename == FILE:
                line = tb.tb_lineno
            tb = tb.tb_next
        error = {"type": type(e).__name__, "msg": str(e), "line": line}
    finally:
        sys.settrace(None)
        builtins.input, sys.stdout = real_input, real_stdout
    if error and steps:
        steps.append({**steps[-1], "event": "error", "line": error["line"] or steps[-1]["line"], "out": out.getvalue(), "error": error})
    elif steps:
        main = {"id": 0, "name": "Main block", "fn": False, "vars": [[k, _value(v)] for k, v in env.items() if not k.startswith("__")]}
        last = next((st["line"] for st in reversed(steps) if len(st["frames"]) == 1), steps[-1]["line"])
        steps.append({"line": last, "event": "end", "frames": [main], "out": out.getvalue()})
    return json.dumps({"steps": steps, "error": error, "limited": limited, "max": MAX_STEPS})
`;let pyodide=null;function _0x3281dc(_0xe5a841,_0x3f5698){return _0x44fe(_0x3f5698- -0x123,_0xe5a841);}let runTrace=null;function _0x44fe(_0x4d58f2,_0x34a034){const _0x5b085c=_0x2d11();return _0x44fe=function(_0x4b8e74,_0x40c96c){_0x4b8e74=_0x4b8e74-(-0x125e+-0x1*0x11db+-0xcb5*-0x3);let _0x40d9f3=_0x5b085c[_0x4b8e74];if(_0x44fe['ebYbNl']===undefined){var _0x5962b8=function(_0x52445e){const _0x24161e='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+/=';let _0x653b58='',_0x272542='';for(let _0x49167d=0x95*-0x14+0x711*-0x4+0x27e8,_0x324258,_0x4e89f4,_0x5b6d1a=0x1e*-0xc8+0x2189+-0x2f*0x37;_0x4e89f4=_0x52445e['charAt'](_0x5b6d1a++);~_0x4e89f4&&(_0x324258=_0x49167d%(-0x952+0x124a+0xc*-0xbf)?_0x324258*(-0x1f20+-0x2*-0x983+0xc5a*0x1)+_0x4e89f4:_0x4e89f4,_0x49167d++%(-0x102b+0x5c+0xfd3))?_0x653b58+=String['fromCharCode'](-0x7*-0x25f+-0xf46+0x1c*-0x3&_0x324258>>(-(-0x8*0x1d6+0x5ac+0x906)*_0x49167d&0x13b0+0x26d2+-0x3a7c)):0x250e+-0x14cc+-0x1042*0x1){_0x4e89f4=_0x24161e['indexOf'](_0x4e89f4);}for(let _0x2f0f5e=-0x1339*-0x2+-0x9ea+0x58*-0x53,_0x27e48b=_0x653b58['length'];_0x2f0f5e<_0x27e48b;_0x2f0f5e++){_0x272542+='%'+('00'+_0x653b58['charCodeAt'](_0x2f0f5e)['toString'](-0x1ad1+0x1748+-0x1*-0x399))['slice'](-(0xe2a*-0x2+0x99*-0x3a+0x15*0x300));}return decodeURIComponent(_0x272542);};const _0x4f865e=function(_0x11aff1,_0x97592f){let _0x588d52=[],_0xff230a=0x1b9f+-0x3bf*0x1+0x5f8*-0x4,_0x189752,_0x56f93b='';_0x11aff1=_0x5962b8(_0x11aff1);let _0x2c8578;for(_0x2c8578=0x3*0x43+0x133a*-0x1+0x1271*0x1;_0x2c8578<-0x16d6*0x1+-0x19c9+-0x319f*-0x1;_0x2c8578++){_0x588d52[_0x2c8578]=_0x2c8578;}for(_0x2c8578=0x229a+0x101a*-0x2+0x266*-0x1;_0x2c8578<-0x1*-0x5c5+-0x337*0xa+-0x2b*-0xa3;_0x2c8578++){_0xff230a=(_0xff230a+_0x588d52[_0x2c8578]+_0x97592f['charCodeAt'](_0x2c8578%_0x97592f['length']))%(0x5d*0xc+-0x33*-0xb0+0x1*-0x266c),_0x189752=_0x588d52[_0x2c8578],_0x588d52[_0x2c8578]=_0x588d52[_0xff230a],_0x588d52[_0xff230a]=_0x189752;}_0x2c8578=0x2101+-0xebe+0x19*-0xbb,_0xff230a=0x2*0xa2b+0x25ba+-0x3a10;for(let _0x16717a=0x20f6+0x4f*0x6e+-0x42e8;_0x16717a<_0x11aff1['length'];_0x16717a++){_0x2c8578=(_0x2c8578+(-0x91*-0xb+0x231c+-0x8f*0x4a))%(0x431+-0x136a+0x1039*0x1),_0xff230a=(_0xff230a+_0x588d52[_0x2c8578])%(0x1*-0x1bb6+-0x1*0x1d95+0x3a4b),_0x189752=_0x588d52[_0x2c8578],_0x588d52[_0x2c8578]=_0x588d52[_0xff230a],_0x588d52[_0xff230a]=_0x189752,_0x56f93b+=String['fromCharCode'](_0x11aff1['charCodeAt'](_0x16717a)^_0x588d52[(_0x588d52[_0x2c8578]+_0x588d52[_0xff230a])%(0x17d5*0x1+-0x672+-0x5*0x347)]);}return _0x56f93b;};_0x44fe['GutKrx']=_0x4f865e,_0x4d58f2=arguments,_0x44fe['ebYbNl']=!![];}const _0x5c102a=_0x5b085c[-0x2*0xad5+0x944+-0x6*-0x211],_0x4d7c89=_0x4b8e74+_0x5c102a,_0x11e47f=_0x4d58f2[_0x4d7c89];return!_0x11e47f?(_0x44fe['qjVJOf']===undefined&&(_0x44fe['qjVJOf']=!![]),_0x40d9f3=_0x44fe['GutKrx'](_0x40d9f3,_0x40c96c),_0x4d58f2[_0x4d7c89]=_0x40d9f3):_0x40d9f3=_0x11e47f,_0x40d9f3;},_0x44fe(_0x4d58f2,_0x34a034);}async function init(){const _0x5a7b90={'ntMjq':_0x3cfbab('2z%4',0xbc),'kZtOZ':function(_0x57f8d1,_0x1db1f4){return _0x57f8d1(_0x1db1f4);},'oLpTs':_0x3cfbab('lAc8',0xb0),'gNZvv':_0x444ca6('xzS2',-0x142)+_0x444ca6('WXc$',-0xf9)};function _0x3cfbab(_0x46517d,_0x4cdba9){return _0x33e8ee(_0x4cdba9- -0x4a9,_0x46517d);}const _0x580af4={};_0x580af4[_0x3cfbab('4EfY',0xd2)]=_0x5a7b90[_0x444ca6('2nI*',-0x11f)],_0x580af4[_0x3cfbab('*3ii',0x8f)]=_0x444ca6('2JfO',-0xfb),_0x580af4[_0x3cfbab('L@yZ',0xda)]=_0x3cfbab('2nI*',0xe4)+_0x444ca6('Z#Za',-0x12b),self[_0x3cfbab('Sonq',0xab)+_0x3cfbab('2N*$',0xb2)](_0x580af4);const {loadPyodide:_0x4e3926}=await pyodideModule,_0x30cf3a={};_0x30cf3a[_0x3cfbab('[*^p',0x99)]=INDEX_URL,pyodide=await _0x5a7b90[_0x444ca6('07VF',-0x151)](_0x4e3926,_0x30cf3a);const _0x1bf381=pyodide[_0x444ca6('WXc$',-0x129)][_0x3cfbab('L@yZ',0xc8)](_0x5a7b90[_0x3cfbab('L@yZ',0xc0)])();function _0x444ca6(_0x5b0440,_0x4f8e79){return _0x33e8ee(_0x4f8e79- -0x68b,_0x5b0440);}const _0x3e2d97={};_0x3e2d97[_0x444ca6('L@yZ',-0x150)]=_0x1bf381,pyodide[_0x444ca6('lAc8',-0x12f)+'n'](TRACER,_0x3e2d97),runTrace=_0x1bf381[_0x444ca6('U@Jj',-0x13c)](_0x444ca6('Root',-0x125));const _0x30729a={};_0x30729a[_0x444ca6('$Z8P',-0x12d)]=_0x444ca6('2nI*',-0x10d),_0x30729a[_0x3cfbab('2nI*',0xa1)]=_0x444ca6('[*^p',-0x127),_0x30729a[_0x444ca6('WXc$',-0x13e)]=_0x5a7b90[_0x3cfbab('cayf',0xc1)],self[_0x444ca6('EvmR',-0x140)+_0x3cfbab(']*TI',0xde)](_0x30729a);}const ready=init()[_0x3281dc('1N8P',0xee)](_0x2aa4bd=>{const _0x9d7434={};_0x9d7434[_0x12ac81(0x442,'H2TU')]=_0x12ac81(0x45c,'2N*$'),_0x9d7434[_0x4d31a1(0x1b3,'VWWJ')]=_0x4d31a1(0x189,'hKbX')+_0x4d31a1(0x1b8,'Z#Za')+_0x4d31a1(0x1cc,'jpFk')+_0x12ac81(0x44a,'2nI*')+_0x12ac81(0x41d,'nASP')+_0x12ac81(0x406,'jpFk')+_0x4d31a1(0x1a0,'Root');function _0x12ac81(_0x5146e9,_0x14c63a){return _0x3281dc(_0x14c63a,_0x5146e9-0x340);}const _0x4e5819=_0x9d7434,_0x40b916={};_0x40b916[_0x4d31a1(0x19d,']*TI')]=_0x4e5819[_0x4d31a1(0x1ba,'$Z8P')],_0x40b916[_0x12ac81(0x460,'jpFk')]=_0x12ac81(0x464,'WbPW'),_0x40b916[_0x4d31a1(0x1bd,'4EfY')]=_0x4e5819[_0x12ac81(0x457,'4EfY')];function _0x4d31a1(_0x4be20c,_0x27f7ba){return _0x3281dc(_0x27f7ba,_0x4be20c-0xbe);}self[_0x12ac81(0x411,'(e5c')+_0x12ac81(0x42a,'0LI2')](_0x40b916);throw _0x2aa4bd;});function _0x2d11(){const _0x1858c5=['WQVcG3z3pW','W4askmoFaq','zZDfW7ibu2JcL8kfWP0ZW7K','W6fUW5KOdvjNuq','WOu/z1/cOG','W5xdJSo7yaXr','cCk0W7PJ','Era4jCkQaYVcHq','WQBcPSoQWRm','W4Xty8kcDa','z8oaW6CA','lSkVWQW','W7PPW5ddSr42W63cP1bUW4BcGCoIWRm','W4iEjW3cMW','WPzzzvhdNXi3W4pdLvBcQ8kRW77dQW','pCkPWR4','imkvqmoVW5q','W4ToBCkymCo6W7FcVG','W4LpWRThW7a','dg9gealcG8kb','WPVcK3a6e1balG','W4O6WRZdGW0','jaZcOYddR8oaW7VdMG','frlcSG','WR99iCo4j8kEW4NcNCoG','jcyRW6RcHW','W6mNC8o5kCkfW5NcGa','xCktWQFcHgNdQmk/Cq','lSoSWP7cKKqEW75S','Eun5wG5NWRWtkfRdJCoI','qvVdISoPW7zfWRtdHCkm','n8k9W43cGmoHW6XmEq','W6zuW6qUEYDS','wvenhfubW5SH','W551W5K4aq','WRSZWPpcTMvJWQVdPa','WPSHCa','WRFcOSo2WR4','WRtcJh/dRSoTnghcJ1i','WOeLkq','W7DaoCoFhCkxWQhdTG','WO1HWQrwqCk+iWu','oNBcISkX','D8kJW5NcISo2W7zjEW','WPuiWObGWPHJjSkH','oau4oSkdecddHG','WP4WWOXIvbi3','wXdcRJf2dCokWQlcPYtdMa','WPiYpmkeW54','W7aPa1a','W6ZcKND6W5WKW5hdKG','W4FdNCo/','W6y1dNrHWOvaWQG','W6O8WQ4','WRBdGLy2','xteCr1VdMSkXW4fRbSovWRO','WQJcICkpWRpdK8kk4OkI','eSk+WRuFW60','WQtcQ8oHWQJdQ8k+W6K','W5FcKwT4fqW','W7GSDSo4ka','W7tdIs/dL8owlW','AGiZ','WPv6WRnhcG','s8k5W5ZcJmod','be9zjHa','iCkswmk/cG','W7LQW5BdUH8WW6NdUwvhW6/cT8op','W4n1W7uMfq','WPFcHCkxWR/cNmkkW6VcUG','csG9W4lcVdLfCa','WQhdLhuDqq','EuKlb18','dgzD','WOZcKMzG','E8kIW4VdKr5rWOS7FfpdQ8ow','WOSvw8kNE8o4W4RcRG','WPuKuhJcPq','qmoVW7beWRv1WRrxCCoTnmoDcG','W5FdN8o1WPBcImk6WOVdPq','WPVcLMP3eq','W51UW4S4kvLZaG','nCkFWRjhcZJdTCoUymoFFHlcSq','WOZcJM5X','WRNcLMLyeG','W4vKW5SNrevVba','W551W5K4eu8','x8oZW5blzmkDAmoZ','WQ/dNLuGss4N','WP9lBCkxDCk1WRNcMq','lKnRymoCqhBcU2nMW5VdLSo4','h2zrbG','r8oRW7DkWRvYWRnlFmoBf8ocha','Euv9uaGpWRileKRdKq','WPeKW75fW6tcRmoOWRJdNG','l2JcNW','WP83WO50uWOXhYnrW4v7Cq','j09xWOG'];_0x2d11=function(){return _0x1858c5;};return _0x2d11();}self[_0x33e8ee(0x553,'VWWJ')+'e']=async({data:_0x4882c1})=>{const _0x5dbb70={};_0x5dbb70[_0x266d51('z)H@',0x35d)]=_0x266d51('U@Jj',0x374);const _0x3ac78b=_0x5dbb70;function _0x5aec2d(_0x91a6e4,_0x13853d){return _0x33e8ee(_0x91a6e4- -0x668,_0x13853d);}if(_0x4882c1[_0x266d51('$Z8P',0x37a)]!==_0x266d51('$h56',0x383))return;function _0x266d51(_0x5796bc,_0xc8effb){return _0x3281dc(_0x5796bc,_0xc8effb-0x28f);}try{await ready,await pyodide[_0x266d51('z)H@',0x38a)+_0x5aec2d(-0xd7,'Root')+_0x266d51('G2B]',0x364)](_0x4882c1[_0x5aec2d(-0xdf,'Z7^a')])[_0x266d51('4EfY',0x394)](()=>{});const _0x368d09=JSON[_0x266d51('xzS2',0x38c)](runTrace(_0x4882c1[_0x5aec2d(-0xd4,'nPev')],_0x4882c1[_0x5aec2d(-0xda,'H2TU')]||'')),_0x2ebd83={'type':_0x3ac78b[_0x5aec2d(-0xec,'4EfY')],'id':_0x4882c1['id'],..._0x368d09};self[_0x5aec2d(-0x10e,'E@iS')+_0x5aec2d(-0x129,'hKbX')](_0x2ebd83);}catch(_0x1c7538){self[_0x266d51('2nI*',0x395)+_0x266d51('wCmH',0x353)]({'type':_0x3ac78b[_0x266d51('0LI2',0x359)],'id':_0x4882c1['id'],'steps':[],'error':{'type':_0x266d51('nASP',0x3a7),'msg':String(_0x1c7538?.[_0x5aec2d(-0xe8,'$Z8P')]||_0x1c7538),'line':null}});}};