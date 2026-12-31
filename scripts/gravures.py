"""Les gravures du jeu : découpées, passées au trait, posées dans public/gravures/.

    mkdir -p travail/d && cd travail
    # les sept originaux de la Wellcome Collection (resources/gravures/SOURCES.md),
    # nommés hd-poisson.jpg, hd-reveil.jpg, hd-ecorche.jpg, hd-dodo.jpg,
    # hd-scarabee.jpg, hd-crustaces.jpg, hd-mains.jpg
    python3 ../scripts/gravures.py

Les images sortent dans travail/d/ ; il faut ImageMagick. Deux méthodes :
`poly`, un contour tracé à la main quand le fond est chargé ; `auto`, la
silhouette trouvée d'elle-même quand il est blanc.
"""
import subprocess as sp
K=1.0478
def run(*a): sp.run([str(x) for x in a],check=True)
PAP='#f3eee1'
def poly(src,crop,polys,out,larg,dx=0,k=K,niv='22%,72%'):
    """crop de l'original -> 900 px de large ; polygones en px affichés"""
    w,h=map(int,crop.split('+')[0].split('x'))
    s=1600/900
    run('convert',src,'-crop',crop,'+repage','-resize','1350x','-colorspace','Gray','-normalize','-level',niv,'_i.png')
    W,H=map(int,sp.check_output(['identify','-format','%w %h','_i.png']).split())
    f=1350/900*k
    d=' '.join('polygon '+' '.join(f'{(x-dx)*f:.0f},{y*f:.0f}' for x,y in p) for p in polys)
    run('convert','-size',f'{W}x{H}','xc:black','-fill','white','-draw',d,'-blur','0x0.7','_m.png')
    fini(out,larg)
def fini(out,larg):
    # encre noire sur papier : le gris devient une trame franche, comme un cliché au trait
    run('convert','_i.png','-fill','#0b0a08','-tint','0','_g.png')
    run('convert','_i.png','+level-colors','#0b0a08,'+PAP,'_m.png','-alpha','off','-compose','CopyOpacity','-composite','-trim','+repage','-resize',f'{larg}x','-quality','82','d/'+out)
corps=[(160,690),(140,660),(118,620),(106,570),(108,500),(125,430),(150,370),(190,300),(215,250),(235,205),(262,160),(300,110),(340,75),(390,55),(450,47),(510,50),(560,70),(600,105),(640,150),(670,200),(680,250),(680,290),(715,340),(740,390),(755,450),(760,520),(757,590),(745,640),(720,680),(712,690)]
ep=[[(395,60),(400,20),(408,2),(416,30),(428,58)],[(468,55),(466,12),(482,0),(496,22),(497,55)],[(522,60),(543,30),(555,6),(562,30),(552,68)],[(555,80),(582,55),(601,57),(592,85),(575,105)],[(605,140),(640,128),(654,110),(650,146),(622,166)],[(655,195),(685,165),(693,148),(692,186),(670,216)],[(675,268),(715,258),(740,230),(737,268),(690,283)],[(720,362),(755,345),(773,322),(770,356),(735,377)],[(745,440),(785,433),(804,416),(800,441),(755,454)],[(750,503),(795,509),(819,493),(807,519),(755,525)],[(750,580),(795,584),(819,568),(802,596),(750,600)],[(715,662),(760,667),(790,663),(765,682),(712,684)],
[(350,85),(329,50),(326,13),(341,40),(366,68)],[(300,135),(277,100),(266,60),(291,90),(312,120)],[(265,190),(229,160),(220,113),(241,145),(272,165)],[(230,252),(194,225),(178,170),(206,205),(236,232)],[(200,293),(164,286),(141,236),(171,262),(207,275)],[(165,358),(124,351),(100,310),(131,335),(172,345)],[(135,423),(99,411),(80,373),(106,398),(142,412)],[(118,502),(74,496),(46,468),(76,478),(118,488)],[(116,593),(69,594),(40,570),(71,578),(116,583)],[(160,678),(110,688),(73,653),(111,669),(156,666)]]
poly('hd-poisson.jpg','1600x1760+0+60',[corps]+ep,'tete-poisson.webp',760)
cage=[(10,345),(640,345),(642,375),(620,382),(618,798),(640,806),(642,850),(632,856),(646,890),(278,1020),(12,896),(14,806),(30,798),(28,382),(8,372)]
poly('hd-reveil.jpg','1000x1500+380+330',[cage],'corps-reveil.webp',700)
dome=[(8,362),(270,408),(642,372),(600,346),(632,338),(625,300),(618,258),(612,240),(590,170),(545,100),(490,55),(400,20),(345,8),(260,20),(170,55),(100,115),(65,180),(52,255),(25,262),(22,300),(28,340),(10,355)]
poly('hd-reveil.jpg','1000x1500+380+330',[dome],'tete-cloche.webp',640)
jambes=[(330,60),(488,60),(480,110),(455,170),(470,210),(500,255),(515,290),(515,400),(512,437),(495,430),(506,465),(490,512),(480,560),(470,640),(455,700),(432,745),(437,765),(470,778),(506,795),(500,808),(470,813),(400,806),(360,801),(357,780),(371,745),(374,680),(368,620),(374,560),(408,500),(413,440),(390,380),(356,300),(348,240),(352,330),(347,400),(328,440),(302,472),(255,492),(217,522),(172,572),(133,612),(117,650),(112,700),(132,735),(110,752),(84,737),(58,690),(38,652),(34,630),(60,613),(90,568),(110,518),(140,468),(200,447),(235,418),(244,350),(239,290),(254,240),(268,205),(244,182),(241,150),(258,110),(298,75)]
poly('hd-ecorche.jpg','1093x1100+0+600',[jambes],'jambes-ecorche.webp',560,k=K,niv='18%,70%')
# silhouettes automatiques : fond propre
def auto(src,crop,out,larg,ferme=9,rot=0,niv='20%,74%',seuil='66%',redim='1400x'):
    run('convert',src,'-crop',crop,'+repage','-colorspace','Gray','-rotate',rot,'-resize',redim,'-normalize','-level',niv,'_i.png')
    run('convert','_i.png','-blur','0x1.2','-threshold',seuil,'-negate','-morphology','Close',f'Disk:{ferme}','-bordercolor','black','-border','2','-fill','red','-draw','color 0,0 floodfill','-fill','white','+opaque','red','-fill','black','-opaque','red','-shave','2x2','-morphology','Open','Disk:4','-define','connected-components:mean-color=true','-define','connected-components:area-threshold=9000','-connected-components','8','-blur','0x0.7','_m.png')
    fini(out,larg)
auto('hd-dodo.jpg','440x500+70+85','tete-dodo.webp',620,redim='1200x')
auto('hd-scarabee.jpg','1330x720+150+60','corps-scarabee.webp',560,rot=-90)
auto('hd-crustaces.jpg','1300x560+90+1920','jambes-homard.webp',620,rot=90)
auto('hd-mains.jpg','260x560+950+70','main.webp',420,redim='800x')
