import {useEffect,useRef,useState} from 'react';
import {Application,Assets,Container,Graphics,Sprite,Text, type Texture} from 'pixi.js';
import type {Replay,Route} from './game';
const W=900,H=600;
const spots:Record<Route,[number,number]>={'Front door':[125,481],Skylight:[337,282],'Delivery hatch':[800,357]};
const target=[553,346];
const artNames=['thief-teal','thief-plum','dog','goose'];
const URLS=artNames.map(n=>'/art/'+n+'.webp');
const smooth=(n:number)=>(1-Math.cos(n*Math.PI))/2;
export default function Stage({replay,play,trophy}:{replay:Replay|null;play:number;trophy?:string}){
 const node=useRef<HTMLDivElement>(null);
 const [caption,setCaption]=useState('');
 useEffect(()=>{
  const host=node.current;if(!host)return;
  let cancelled=false, ready=false;
  const app=new Application();setCaption('');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start=async()=>{
   try{
    await app.init({width:W,height:H,preference:'webgl',backgroundAlpha:0,antialias:false,resolution:Math.min(1.5,Math.max(.75,host.clientWidth*devicePixelRatio/W)),hello:false});
    ready=true;if(cancelled){app.destroy({removeView:true},{children:true});return;}
    app.canvas.setAttribute('aria-hidden','true');host.appendChild(app.canvas);
    const loaded=await Assets.load<Texture>(URLS);if(cancelled)return;
    const scene=new Container();app.stage.addChild(scene);const aura=new Graphics();scene.addChild(aura);
    const sprite=(i:number,height:number)=>{
     const s=new Sprite(loaded[URLS[i]]);s.anchor.set(.5,1);s.scale.set(height/s.texture.height);scene.addChild(s);return s;
    };
    const activeTrophy=replay?.trophy??trophy;
    const alternate:Record<string,string>={'The Cursed Gnome':'🧙','The Velvet Toilet':'🚽','The Haunted Lamp':'🏮'};
    const glyph=activeTrophy?alternate[activeTrophy]:undefined;
    const prize=glyph?new Text({text:glyph,style:{fontSize:54}}):sprite(3,70);
    if(glyph)scene.addChild(prize);prize.anchor.set(.5,1);
    prize.position.set(...(target as [number,number]));
    const dog=sprite(2,76);dog.position.set(676,410);
    const thief=sprite(0,98);thief.visible=false;
    const flecks=new Graphics();scene.addChild(flecks);
    if(!replay||reduced){if(replay)setCaption(replay.beats.at(-1)?.line??'');app.stop();app.render();return;}
    let ms=0,last=-1;
    const step=app.ticker.add((ticker)=>{
     ms+=Math.min(ticker.deltaMS,45);
     const index=Math.min(Math.floor(ms/1200),replay.beats.length-1);
     const phase=Math.min(1,Math.max(0,(ms-index*1200)/1000));
     const beat=replay.beats[index];
     if(index!==last){last=index;setCaption(beat.line);}
     const [x,y]=beat.route?spots[beat.route]:[360,424];
     const s=smooth(phase);const ending=['caught','stolen','decoy','clash'].includes(beat.kind);
     const quiet=beat.kind==='quiet';
     const from=ending?[500,430]:[x,y],to=ending?[179+(beat.kind==='stolen'?530:0),468]:[500,430];
     thief.texture=loaded[URLS[beat.actor===1?1:0]];
     const scale=98/thief.texture.height;thief.scale.set((to[0]<from[0]?-1:1)*scale,scale*(1+.07*Math.sin(phase*24)));
     thief.visible=!quiet;
     thief.position.set(from[0]+(to[0]-from[0])*s,from[1]+(to[1]-from[1])*s-Math.abs(Math.sin(phase*19))*7);
     thief.alpha=Math.min(1,phase*8+.15,ending?(1-phase)*8+.08:1);
     dog.x=beat.kind==='caught'?676-170*s:676;dog.rotation=beat.kind==='caught'?Math.sin(phase*24)*.14:0;
     const stolen=replay.beats.slice(0,index).some(b=>b.kind==='stolen');
     prize.visible=!stolen;
     prize.position.set(beat.kind==='stolen'?thief.x+27:target[0],beat.kind==='stolen'?thief.y-20:target[1]+Math.sin(ms/250)*2);
     aura.clear();
     if(prize.visible)aura.ellipse(prize.x,prize.y-5,42,11).fill({color:0xeec078,alpha:.17+.06*Math.sin(ms/180)});
     flecks.clear();
     if(beat.kind==='counter'||beat.kind==='stolen'||beat.kind==='caught'||beat.kind==='decoy'){
      for(let i=0;i<8;i++){const angle=i*Math.PI/4;const radius=phase*55;flecks.circle(thief.x+Math.cos(angle)*radius,thief.y-55+Math.sin(angle)*radius,2+(i%3)).fill({color:beat.kind==='caught'?0xf88c65:0xffd693,alpha:1-phase});}
     }
     if(ms>=replay.beats.length*1200){thief.visible=false;app.stop();}
    });
    return step;
   }catch{
    if(!cancelled&&replay)setCaption(replay.beats.at(-1)?.line??'');
   }
  };
  void start();
  return ()=>{cancelled=true;if(ready)app.destroy({removeView:true},{children:true});};
 },[replay,play,trophy]);
 return <div className="stage" ref={node}><img className="shop" src="/art/shop.webp" alt="An isometric antique shop with a skylight, entry and side hatch"/>{caption&&<p className="subtitle">{caption}</p>}</div>;
}
